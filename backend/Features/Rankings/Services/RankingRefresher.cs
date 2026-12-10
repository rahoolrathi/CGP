using CgbSteps.Api.Common.Caching;
using Microsoft.Extensions.Caching.Hybrid;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Rankings.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Rankings.Services;

/// <summary>Rebuilds the ranking snapshot tables. Flagged days never count.</summary>
public sealed class RankingRefresher(AppDbContext db, IRealtime realtime, HybridCache cache, TimeProvider clock)
{
    public const string UpdatedEvent = "rankings.updated";

    public async Task RefreshAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var today = RankingPeriods.QatarToday(now);
        // Test departments (and their people) never appear in rankings.
        var members = await db.Set<Account>().AsNoTracking()
            .Where(a => !a.Employee.Department.IsHidden)
            .Select(a => new { a.EmployeeId, a.Employee.DepartmentId })
            .ToListAsync(cancellationToken);
        var memberCounts = members.GroupBy(m => m.DepartmentId).ToDictionary(g => g.Key, g => g.Count());

        foreach (var period in RankingPeriods.All)
        {
            var start = RankingPeriods.Start(period, today);
            var steps = await db.DailyActivities.AsNoTracking()
                .Where(a => a.Date >= start && a.Date <= today && !a.IsFlagged && a.Steps > 0)
                .GroupBy(a => a.EmployeeId)
                .Select(g => new { EmployeeId = g.Key, Steps = g.Sum(a => a.Steps) })
                .ToDictionaryAsync(x => x.EmployeeId, x => x.Steps, cancellationToken);

            var ranked = members
                .Where(m => steps.ContainsKey(m.EmployeeId))
                .Select(m => (m.EmployeeId, m.DepartmentId, Steps: steps[m.EmployeeId]))
                .OrderByDescending(m => m.Steps).ThenBy(m => m.EmployeeId)
                .ToList();

            var old = await db.Set<PersonRanking>().Where(r => r.Period == period).ToDictionaryAsync(r => r.EmployeeId, cancellationToken);
            var deptRank = new Dictionary<Guid, int>();
            for (var i = 0; i < ranked.Count; i++)
            {
                var (employeeId, departmentId, total) = ranked[i];
                var dRank = deptRank[departmentId] = deptRank.GetValueOrDefault(departmentId) + 1;
                if (!old.Remove(employeeId, out var row))
                {
                    row = new PersonRanking { Period = period, EmployeeId = employeeId };
                    db.Add(row);
                }
                else
                {
                    row.PreviousRank = row.Rank != i + 1 ? row.Rank : row.PreviousRank;
                    row.PreviousDepartmentRank = row.DepartmentId == departmentId && row.DepartmentRank != dRank ? row.DepartmentRank : row.PreviousDepartmentRank;
                }

                row.DepartmentId = departmentId;
                row.Steps = total;
                row.Rank = i + 1;
                row.DepartmentRank = dRank;
                row.UpdatedAt = now;
            }

            db.RemoveRange(old.Values);

            var departments = memberCounts
                .Select(d =>
                {
                    var total = ranked.Where(r => r.DepartmentId == d.Key).Sum(r => (long)r.Steps);
                    return (DepartmentId: d.Key, Members: d.Value, Total: total, Average: (double)total / d.Value);
                })
                // A department with no steps yet is not ranked: three departments at 0 under a
                // crown say nothing. It joins the board with its first synced steps.
                .Where(d => d.Total > 0)
                .OrderByDescending(d => d.Average).ThenBy(d => d.DepartmentId)
                .ToList();
            var oldDepartments = await db.Set<DepartmentRanking>().Where(r => r.Period == period).ToDictionaryAsync(r => r.DepartmentId, cancellationToken);
            for (var i = 0; i < departments.Count; i++)
            {
                var d = departments[i];
                if (!oldDepartments.Remove(d.DepartmentId, out var row))
                {
                    row = new DepartmentRanking { Period = period, DepartmentId = d.DepartmentId };
                    db.Add(row);
                }
                else if (row.Rank != i + 1)
                {
                    row.PreviousRank = row.Rank;
                }

                row.Rank = i + 1;
                row.MemberCount = d.Members;
                row.TotalSteps = d.Total;
                row.AverageSteps = Math.Round(d.Average);
                row.UpdatedAt = now;
            }

            db.RemoveRange(oldDepartments.Values);
        }

        await db.SaveChangesAsync(cancellationToken);
        await cache.RemoveByTagAsync(CacheKeys.RankingsTag, cancellationToken);
        await realtime.SendToAllAsync(UpdatedEvent, new { updatedAt = now }, cancellationToken);
    }
}
