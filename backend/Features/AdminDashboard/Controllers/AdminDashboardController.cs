using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.AdminDashboard.Dtos;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Challenges.Entities;
using CgbSteps.Api.Features.Kudos.Entities;
using CgbSteps.Api.Features.Support.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.AdminDashboard.Controllers;

[ApiController]
[Route("api/v1/admin/dashboard")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class AdminDashboardController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    [HttpGet]
    public async Task<DashboardCounts> Get(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var today = QatarTimeHelper.ToQatarDate(now);
        var weekAgo = now.AddDays(-7);
        var todays = db.DailyActivities.Where(a => a.Date == today);
        return new DashboardCounts(
            await db.Employees.CountAsync(cancellationToken),
            await db.Accounts.CountAsync(cancellationToken),
            await todays.CountAsync(cancellationToken),
            await todays.Where(a => !a.IsFlagged).SumAsync(a => (long)a.Steps, cancellationToken),
            await db.DailyActivities.CountAsync(a => a.IsFlagged && a.Date >= today.AddDays(-30), cancellationToken),
            await db.Set<Challenge>().CountAsync(c => c.StartsOn <= today && c.EndsOn >= today && c.EndedAt == null && c.SettledAt == null, cancellationToken),
            await db.Set<KudosPost>().CountAsync(p => p.CreatedAt >= weekAgo && p.HiddenAt == null, cancellationToken),
            await db.Set<KudosReport>().CountAsync(r => r.ResolvedAt == null, cancellationToken),
            await db.Set<SupportReport>().CountAsync(r => r.ResolvedAt == null, cancellationToken));
    }

    /// <summary>Last 14 days of company steps and the last 7 days' department averages, for the charts.</summary>
    [HttpGet("trends")]
    public async Task<DashboardTrends> Trends(CancellationToken cancellationToken)
    {
        const int days = 14;
        const int departmentDays = 7;
        var today = QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
        var from = today.AddDays(1 - days);
        var counted = db.DailyActivities.AsNoTracking().Where(a => a.Date >= from && a.Date <= today && !a.IsFlagged);

        var totals = await counted
            .GroupBy(a => a.Date)
            .Select(g => new { Date = g.Key, Steps = g.Sum(a => (long)a.Steps), People = g.Count() })
            .ToDictionaryAsync(d => d.Date, cancellationToken);
        var series = Enumerable.Range(0, days)
            .Select(i => from.AddDays(i))
            .Select(d => totals.TryGetValue(d, out var t) ? new DailyTotal(d, t.Steps, t.People) : new DailyTotal(d, 0, 0))
            .ToList();

        var departmentFrom = today.AddDays(1 - departmentDays);
        var departments = await counted
            .Where(a => a.Date >= departmentFrom)
            .Join(db.Employees, a => a.EmployeeId, e => e.Id, (a, e) => new { a.Steps, e.DepartmentId, Department = e.Department.Name })
            .GroupBy(x => new { x.DepartmentId, x.Department })
            .Select(g => new { g.Key.DepartmentId, g.Key.Department, Average = g.Average(x => (double)x.Steps) })
            .ToListAsync(cancellationToken);

        return new DashboardTrends(
            series,
            [.. departments
                .OrderByDescending(d => d.Average)
                .Select(d => new DepartmentAverage(d.DepartmentId.ToString(), d.Department, (int)Math.Round(d.Average)))]);
    }
}
