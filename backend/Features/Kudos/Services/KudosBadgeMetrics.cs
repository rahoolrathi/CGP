using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Badges.Entities;
using CgbSteps.Api.Features.Badges.Interfaces;
using CgbSteps.Api.Features.Kudos.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Kudos.Services;

public sealed class KudosBadgeMetrics(AppDbContext db) : IBadgeMetricSource
{
    public async Task<Dictionary<(Guid EmployeeId, BadgeMetric Metric), long>> ReadAsync(IReadOnlyCollection<Guid> employeeIds, CancellationToken cancellationToken)
    {
        var sent = await db.Set<KudosPost>().Where(p => employeeIds.Contains(p.AuthorId) && p.HiddenAt == null)
            .GroupBy(p => p.AuthorId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(cancellationToken);
        var gifts = await db.Set<KudosCoinEvent>().Where(e => employeeIds.Contains(e.GiverId) && e.IsGift)
            .GroupBy(e => e.GiverId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(cancellationToken);
        var received = await db.Set<KudosRecipient>()
            .Where(r => employeeIds.Contains(r.EmployeeId) && db.Set<KudosPost>().Any(p => p.Id == r.PostId && p.HiddenAt == null))
            .GroupBy(r => r.EmployeeId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(cancellationToken);

        var result = new Dictionary<(Guid, BadgeMetric), long>();
        sent.ForEach(x => result[(x.Key, BadgeMetric.KudosSent)] = x.Count);
        gifts.ForEach(x => result[(x.Key, BadgeMetric.GiftsSent)] = x.Count);
        received.ForEach(x => result[(x.Key, BadgeMetric.KudosReceived)] = x.Count);
        return result;
    }
}
