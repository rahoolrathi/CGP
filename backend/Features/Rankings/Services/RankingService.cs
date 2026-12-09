using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Departments.Helpers;
using CgbSteps.Api.Features.Profile.Entities;
using CgbSteps.Api.Features.Rankings.Dtos;
using CgbSteps.Api.Features.Rankings.Entities;
using CgbSteps.Api.Common.Caching;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;

namespace CgbSteps.Api.Features.Rankings.Services;

/// <summary>
/// Reads the snapshots. Anyone who hides their steps keeps their place, but their id, name
/// and steps are removed here, on the server.
/// </summary>
public sealed class RankingService(AppDbContext db, HybridCache cache, TimeProvider clock)
{
    private const int PageSize = 50;

    public async Task<PeopleRanking> PeopleAsync(Guid me, string period, string scope, string? cursor, CancellationToken cancellationToken)
    {
        var myDepartment = await db.Employees.AsNoTracking().Where(e => e.Id == me)
            .Select(e => new { e.DepartmentId, e.Department.Name }).FirstAsync(cancellationToken);
        var inDepartment = scope == "department";
        var rows = db.Set<PersonRanking>().AsNoTracking().Where(r => r.Period == period);
        if (inDepartment)
        {
            rows = rows.Where(r => r.DepartmentId == myDepartment.DepartmentId);
        }

        var offset = int.TryParse(cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var o) ? o : 0;
        var page = await Join(rows.OrderBy(r => inDepartment ? r.DepartmentRank : r.Rank).Skip(offset).Take(PageSize + 1))
            .ToListAsync(cancellationToken);
        var total = await rows.CountAsync(cancellationToken);
        var updatedAt = await rows.MaxAsync(r => (DateTimeOffset?)r.UpdatedAt, cancellationToken) ?? clock.GetUtcNow();

        var entries = page.Take(PageSize).Select(r => ToEntry(r, me, inDepartment)).ToList();
        return new PeopleRanking(
            period, scope, updatedAt, myDepartment.Name, entries,
            await MeAsync(me, period, inDepartment, total, cancellationToken),
            page.Count > PageSize ? (offset + PageSize).ToString(CultureInfo.InvariantCulture) : null);
    }

    public async Task<DepartmentRankingResponse> DepartmentsAsync(Guid me, string period, CancellationToken cancellationToken)
    {
        var myDepartmentId = await MyDepartmentAsync(me, cancellationToken);

        // The board is the same for everyone until the next ranking job, so it is cached
        // (shared through Redis); only "is mine" and my steps are worked out per person.
        var board = await cache.GetOrCreateAsync(
            CacheKeys.DepartmentRanking(period),
            async ct =>
            {
                var rows = await Departments(period).OrderBy(d => d.Row.Rank).ToListAsync(ct);
                var updated = await db.Set<DepartmentRanking>().Where(r => r.Period == period)
                    .MaxAsync(r => (DateTimeOffset?)r.UpdatedAt, ct);
                return new DepartmentBoard(updated, [.. rows.Select(d => ToEntry(d, Guid.Empty))]);
            },
            tags: [CacheKeys.RankingsTag],
            cancellationToken: cancellationToken);

        var mySteps = await db.Set<PersonRanking>().Where(r => r.Period == period && r.EmployeeId == me).Select(r => r.Steps).FirstOrDefaultAsync(cancellationToken);
        var myId = myDepartmentId.ToString();
        return new DepartmentRankingResponse(
            period,
            board.UpdatedAt ?? clock.GetUtcNow(),
            [.. board.Entries.Select(e => e with { IsMine = e.Id == myId })],
            mySteps);
    }

    public async Task<DepartmentDetail> DepartmentAsync(Guid me, Guid departmentId, string period, CancellationToken cancellationToken)
    {
        var myDepartmentId = await MyDepartmentAsync(me, cancellationToken);
        var department = await Departments(period).FirstOrDefaultAsync(d => d.Row.DepartmentId == departmentId, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        var top = await Join(db.Set<PersonRanking>().AsNoTracking()
                .Where(r => r.Period == period && r.DepartmentId == departmentId)
                .Where(r => !db.Set<EmployeeProfile>().Any(p => p.EmployeeId == r.EmployeeId && p.HideSteps))
                .OrderBy(r => r.DepartmentRank)
                .Take(3))
            .ToListAsync(cancellationToken);
        return new DepartmentDetail(
            ToEntry(department, myDepartmentId),
            [.. top.Select(r => new TopWalker(new RankedPerson(r.Row.EmployeeId.ToString(), r.FullName, r.DepartmentName), r.Row.Steps, r.Row.EmployeeId == me))]);
    }

    private async Task<MyRank?> MeAsync(Guid me, string period, bool inDepartment, int total, CancellationToken cancellationToken)
    {
        var mine = await Join(db.Set<PersonRanking>().AsNoTracking().Where(r => r.Period == period && r.EmployeeId == me)).FirstOrDefaultAsync(cancellationToken);
        if (mine is null)
        {
            return null;
        }

        var rank = inDepartment ? mine.Row.DepartmentRank : mine.Row.Rank;
        var neighbours = await Join(db.Set<PersonRanking>().AsNoTracking()
                .Where(r => r.Period == period && (!inDepartment || r.DepartmentId == mine.Row.DepartmentId))
                .Where(r => inDepartment ? r.DepartmentRank == rank - 1 || r.DepartmentRank == 2 : r.Rank == rank - 1 || r.Rank == 2))
            .ToListAsync(cancellationToken);
        var above = neighbours.FirstOrDefault(n => (inDepartment ? n.Row.DepartmentRank : n.Row.Rank) == rank - 1);
        var second = neighbours.FirstOrDefault(n => (inDepartment ? n.Row.DepartmentRank : n.Row.Rank) == 2);
        var previous = inDepartment ? mine.Row.PreviousDepartmentRank : mine.Row.PreviousRank;

        return new MyRank(
            rank,
            total,
            mine.Row.Steps,
            previous is { } p ? p - rank : null,
            mine.HideSteps,
            above is { HideSteps: false } ? above.Row.Steps - mine.Row.Steps + 1 : null,
            rank == 1 && second is { HideSteps: false } ? mine.Row.Steps - second.Row.Steps : null);
    }

    private static PersonEntry ToEntry(Ranked r, Guid me, bool inDepartment)
    {
        var isMe = r.Row.EmployeeId == me;
        var shown = isMe || !r.HideSteps;
        var rank = inDepartment ? r.Row.DepartmentRank : r.Row.Rank;
        var previous = inDepartment ? r.Row.PreviousDepartmentRank : r.Row.PreviousRank;
        return new PersonEntry(
            rank,
            previous is { } p ? p - rank : null,
            isMe,
            shown ? new RankedPerson(r.Row.EmployeeId.ToString(), r.FullName, r.DepartmentName) : null,
            r.DepartmentName,
            shown ? r.Row.Steps : null);
    }

    private IQueryable<Ranked> Join(IQueryable<PersonRanking> rows) =>
        from r in rows
        join e in db.Employees on r.EmployeeId equals e.Id
        select new Ranked
        {
            Row = r,
            FullName = e.FullName,
            DepartmentName = e.Department.Name,
            HideSteps = db.Set<EmployeeProfile>().Any(p => p.EmployeeId == r.EmployeeId && p.HideSteps),
        };

    private IQueryable<RankedDepartment> Departments(string period) =>
        from r in db.Set<DepartmentRanking>().AsNoTracking()
        where r.Period == period
        join d in db.Departments on r.DepartmentId equals d.Id
        select new RankedDepartment { Row = r, Name = d.Name };

    private Task<Guid> MyDepartmentAsync(Guid me, CancellationToken cancellationToken) =>
        db.Employees.Where(e => e.Id == me).Select(e => e.DepartmentId).FirstAsync(cancellationToken);

    private static DepartmentEntry ToEntry(RankedDepartment d, Guid myDepartmentId)
    {
        var r = d.Row;
        return new DepartmentEntry(
            r.Rank, r.PreviousRank is { } p ? p - r.Rank : null, r.DepartmentId.ToString(), d.Name, DepartmentNames.Initials(d.Name),
            r.MemberCount, r.AverageSteps, r.TotalSteps, r.DepartmentId == myDepartmentId);
    }

    /// <summary>The cached, person-independent part of the department board.</summary>
    public sealed record DepartmentBoard(DateTimeOffset? UpdatedAt, IReadOnlyList<DepartmentEntry> Entries);

    private sealed class RankedDepartment
    {
        public required DepartmentRanking Row { get; init; }

        public required string Name { get; init; }
    }

    private sealed class Ranked
    {
        public required PersonRanking Row { get; init; }

        public required string FullName { get; init; }

        public required string DepartmentName { get; init; }

        public required bool HideSteps { get; init; }
    }
}
