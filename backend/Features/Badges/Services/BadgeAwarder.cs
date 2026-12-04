using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Badges.Entities;
using CgbSteps.Api.Features.Badges.Interfaces;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Coins.Interfaces;
using CgbSteps.Api.Features.Notifications.Entities;
using CgbSteps.Api.Features.Notifications.Services;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Badges.Services;

/// <summary>Recomputes badge progress, and on earning pays the coins and sends a notification.</summary>
public sealed class BadgeAwarder(
    AppDbContext db,
    IEnumerable<IBadgeMetricSource> sources,
    ICoinLedger ledger,
    NotificationService notifications,
    TimeProvider clock)
{
    public async Task<int> RecomputeAsync(IReadOnlyCollection<Guid>? employeeIds, CancellationToken cancellationToken)
    {
        var ids = employeeIds ?? await db.Set<Account>().Select(a => a.EmployeeId).ToListAsync(cancellationToken);
        var awarded = 0;
        foreach (var chunk in ids.Chunk(200))
        {
            awarded += await RecomputeChunkAsync(chunk, cancellationToken);
        }

        return awarded;
    }

    private async Task<int> RecomputeChunkAsync(Guid[] ids, CancellationToken cancellationToken)
    {
        var metrics = new Dictionary<(Guid EmployeeId, BadgeMetric Metric), long>();
        foreach (var source in sources)
        {
            foreach (var (key, value) in await source.ReadAsync(ids, cancellationToken))
            {
                metrics[key] = value;
            }
        }

        var definitions = await db.Set<BadgeDefinition>().AsNoTracking().Where(b => b.IsEnabled).ToListAsync(cancellationToken);
        var existing = await db.Set<EmployeeBadge>()
            .Where(b => ids.Contains(b.EmployeeId))
            .ToDictionaryAsync(b => (b.EmployeeId, b.BadgeId), cancellationToken);

        var now = clock.GetUtcNow();
        var today = QatarTimeHelper.ToQatarDate(now);
        var earned = new List<(Guid EmployeeId, BadgeDefinition Badge)>();
        foreach (var id in ids)
        {
            foreach (var badge in definitions)
            {
                var progress = metrics.GetValueOrDefault((id, badge.Metric));
                if (!existing.TryGetValue((id, badge.Id), out var mine))
                {
                    if (progress == 0)
                    {
                        continue;
                    }

                    mine = EmployeeBadge.Create(id, badge.Id);
                    db.Add(mine);
                }

                if (mine.Update(progress, badge.Target, today, now))
                {
                    earned.Add((id, badge));
                }
            }
        }

        await db.SaveChangesAsync(cancellationToken);

        foreach (var (employeeId, badge) in earned)
        {
            if (badge.Coins > 0)
            {
                await ledger.RunAsync(
                    async ct =>
                    {
                        var reference = $"badge:{badge.Id}";
                        if (!await ledger.HasRefAsync(employeeId, CoinEntryKind.Badge, reference, ct))
                        {
                            await ledger.PostAsync(employeeId, new CoinPosting(CoinEntryKind.Badge, badge.Coins, reference, badge.Id), ct);
                        }

                        return true;
                    },
                    cancellationToken);
            }

            await notifications.NotifyAsync(employeeId, NotificationType.Badge, new { badgeId = badge.Id }, new NotificationExtras(Coins: badge.Coins, TargetId: badge.Id), cancellationToken);
        }

        return earned.Count;
    }
}
