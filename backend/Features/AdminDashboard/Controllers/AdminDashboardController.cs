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
}
