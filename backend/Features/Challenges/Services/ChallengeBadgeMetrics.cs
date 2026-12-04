using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Badges.Entities;
using CgbSteps.Api.Features.Badges.Interfaces;
using CgbSteps.Api.Features.Challenges.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Challenges.Services;

/// <summary>Badge metrics from settled challenges.</summary>
public sealed class ChallengeBadgeMetrics(AppDbContext db) : IBadgeMetricSource
{
    public async Task<Dictionary<(Guid EmployeeId, BadgeMetric Metric), long>> ReadAsync(IReadOnlyCollection<Guid> employeeIds, CancellationToken cancellationToken)
    {
        var rows = await (from p in db.Set<ChallengeParticipant>().AsNoTracking()
                          join c in db.Set<Challenge>() on p.ChallengeId equals c.Id
                          where employeeIds.Contains(p.EmployeeId) && c.SettledAt != null
                          select new { p.EmployeeId, c.Kind, p.Place, p.Reached })
            .ToListAsync(cancellationToken);

        var result = new Dictionary<(Guid, BadgeMetric), long>();
        foreach (var group in rows.GroupBy(r => r.EmployeeId))
        {
            result[(group.Key, BadgeMetric.ChallengesFinished)] = group.Count(r => r.Reached);
            result[(group.Key, BadgeMetric.ChallengePodiums)] = group.Count(r => r.Place is >= 1 and <= 3);
            result[(group.Key, BadgeMetric.ChallengeWins)] = group.Count(r => r.Place == 1);
            result[(group.Key, BadgeMetric.DepartmentRaces)] = group.Count(r => r.Kind == ChallengeKind.DepartmentRace);
        }

        return result;
    }
}
