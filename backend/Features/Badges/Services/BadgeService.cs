using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Badges.Dtos;
using CgbSteps.Api.Features.Badges.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Badges.Services;

public sealed class BadgeService(AppDbContext db, TimeProvider clock)
{
    public async Task<BadgeList> ListAsync(Guid employeeId, CancellationToken cancellationToken)
    {
        var rows = await Query(employeeId).ToListAsync(cancellationToken);
        return new BadgeList([.. rows.Select(r => ToResponse(r.Definition, r.Mine))]);
    }

    public async Task<BadgeResponse> MarkSeenAsync(Guid employeeId, string badgeId, CancellationToken cancellationToken)
    {
        var (definition, mine) = await FindEarnedAsync(employeeId, badgeId, cancellationToken);
        mine.MarkSeen(clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
        return ToResponse(definition, mine);
    }

    public async Task ShareAsync(Guid employeeId, string badgeId, CancellationToken cancellationToken)
    {
        var (_, mine) = await FindEarnedAsync(employeeId, badgeId, cancellationToken);
        mine.MarkShared(clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<AdminBadgeResponse>> AdminListAsync(CancellationToken cancellationToken) =>
        await db.Set<BadgeDefinition>().AsNoTracking()
            .OrderBy(b => b.SortOrder)
            .Select(b => new AdminBadgeResponse(
                b.Id, b.Category, b.Tier, b.Icon, b.Coins, b.Target, b.Unit, b.IsEnabled,
                db.Set<EmployeeBadge>().Count(e => e.BadgeId == b.Id && e.EarnedOn != null)))
            .ToListAsync(cancellationToken);

    public async Task SetEnabledAsync(string badgeId, bool enabled, CancellationToken cancellationToken)
    {
        var definition = await db.Set<BadgeDefinition>().FirstOrDefaultAsync(b => b.Id == badgeId, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFound);
        definition.SetEnabled(enabled);
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<(BadgeDefinition Definition, EmployeeBadge Mine)> FindEarnedAsync(Guid employeeId, string badgeId, CancellationToken cancellationToken)
    {
        var definition = await db.Set<BadgeDefinition>().AsNoTracking().FirstOrDefaultAsync(b => b.Id == badgeId && b.IsEnabled, cancellationToken);
        var mine = await db.Set<EmployeeBadge>().FirstOrDefaultAsync(b => b.EmployeeId == employeeId && b.BadgeId == badgeId, cancellationToken);
        if (definition is null || mine?.EarnedOn is null)
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.NotFound);
        }

        return (definition, mine);
    }

    private IQueryable<(BadgeDefinition Definition, EmployeeBadge? Mine)> Query(Guid employeeId) =>
        from b in db.Set<BadgeDefinition>().AsNoTracking()
        where b.IsEnabled
        join e in db.Set<EmployeeBadge>().AsNoTracking().Where(e => e.EmployeeId == employeeId) on b.Id equals e.BadgeId into mine
        from e in mine.DefaultIfEmpty()
        orderby b.SortOrder
        select ValueTuple.Create(b, e);

    private static BadgeResponse ToResponse(BadgeDefinition b, EmployeeBadge? mine)
    {
        var status = mine?.EarnedOn is null ? "locked" : mine.SeenAt is null ? "new" : "earned";
        return new BadgeResponse(b.Id, b.Category, b.Tier, b.Icon, b.Coins, status, mine?.EarnedOn, Math.Min(mine?.Progress ?? 0, b.Target), b.Target, b.Unit);
    }
}
