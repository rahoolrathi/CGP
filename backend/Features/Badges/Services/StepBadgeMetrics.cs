using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Badges.Entities;
using CgbSteps.Api.Features.Badges.Interfaces;
using CgbSteps.Api.Features.History.Helpers;
using CgbSteps.Api.Features.Profile.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Badges.Services;

/// <summary>
/// Step and streak metrics. EarlyMornings needs step times, which daily totals don't have,
/// so it stays at 0 until hourly data is synced.
/// </summary>
public sealed class StepBadgeMetrics(AppDbContext db) : IBadgeMetricSource
{
    public async Task<Dictionary<(Guid EmployeeId, BadgeMetric Metric), long>> ReadAsync(IReadOnlyCollection<Guid> employeeIds, CancellationToken cancellationToken)
    {
        var days = await db.DailyActivities.AsNoTracking()
            .Where(a => employeeIds.Contains(a.EmployeeId) && !a.IsFlagged)
            .Select(a => new { a.EmployeeId, a.Date, a.Steps })
            .ToListAsync(cancellationToken);
        var goals = await db.Set<EmployeeProfile>().AsNoTracking()
            .Where(p => employeeIds.Contains(p.EmployeeId))
            .ToDictionaryAsync(p => p.EmployeeId, p => p.DailyGoal, cancellationToken);

        var result = new Dictionary<(Guid, BadgeMetric), long>();
        foreach (var group in days.GroupBy(d => d.EmployeeId))
        {
            var goal = goals.GetValueOrDefault(group.Key, EmployeeProfile.DefaultDailyGoal);
            result[(group.Key, BadgeMetric.TotalSteps)] = group.Sum(d => (long)d.Steps);
            result[(group.Key, BadgeMetric.TenKDays)] = group.Count(d => d.Steps >= 10_000);
            result[(group.Key, BadgeMetric.BestStreak)] = StreakCalculator.Best(group.Select(d => new StreakCalculator.Day(d.Date, d.Steps, false)), goal);
        }

        return result;
    }
}
