using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Challenges.Dtos;
using CgbSteps.Api.Features.Challenges.Entities;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Coins.Interfaces;
using CgbSteps.Api.Features.Departments.Helpers;
using CgbSteps.Api.Features.Profile.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Challenges.Services;

/// <summary>
/// What employees see and do. Steps, standings and places come from tables the job fills;
/// colleagues who hide their steps count toward totals but are never listed.
/// </summary>
public sealed class ChallengeService(AppDbContext db, ICoinLedger ledger, TimeProvider clock)
{
    public const double StepsPerKm = 1333;
    private const int ListLimit = 50;
    private const int FinishedShownDays = 60;

    public async Task<ChallengeList> ListAsync(Guid me, bool arabic, CancellationToken cancellationToken)
    {
        var today = Today();
        var since = today.AddDays(-FinishedShownDays);
        var challenges = await db.Set<Challenge>().AsNoTracking()
            .Where(c => c.EndsOn >= since)
            .OrderBy(c => c.StartsOn).ThenBy(c => c.Id)
            .Take(ListLimit)
            .ToListAsync(cancellationToken);
        var viewer = await ViewerAsync(me, cancellationToken);

        var summaries = new List<ChallengeSummary>(challenges.Count);
        foreach (var challenge in challenges)
        {
            summaries.Add(await SummaryAsync(challenge, viewer, arabic, today, cancellationToken));
        }

        var updatedAt = challenges.Max(c => c.StandingsUpdatedAt) ?? clock.GetUtcNow();
        return new ChallengeList(summaries, await ledger.BalanceAsync(me, cancellationToken), updatedAt);
    }

    public async Task<ChallengeDetail> DetailAsync(Guid me, Guid id, bool arabic, CancellationToken cancellationToken)
    {
        var today = Today();
        var challenge = await FindAsync(id, cancellationToken);
        var viewer = await ViewerAsync(me, cancellationToken);
        var summary = await SummaryAsync(challenge, viewer, arabic, today, cancellationToken);
        var standings = challenge.Kind == ChallengeKind.PersonalGoal || summary.Status == "upcoming"
            ? []
            : (await StandingsAsync(id, cancellationToken)).Select(s => s.ToDto(viewer.DepartmentId)).ToList();

        IReadOnlyList<WhoIsIn> whoIsIn = [];
        if (challenge.Kind == ChallengeKind.PersonalGoal)
        {
            whoIsIn = await (from p in Visible(id, me)
                             orderby p.JoinedAt descending
                             select new WhoIsIn(p.EmployeeId.ToString(), p.FullName, p.DepartmentName))
                .Take(20).ToListAsync(cancellationToken);
        }

        IReadOnlyList<MyDay> myDays = [];
        if (summary.Joined && summary.Status == "active")
        {
            var last = challenge.LastCountedDay(today);
            myDays = await db.DailyActivities.AsNoTracking()
                .Where(a => a.EmployeeId == me && !a.IsFlagged && a.Date >= challenge.StartsOn && a.Date <= last)
                .OrderBy(a => a.Date)
                .Select(a => new MyDay(a.Date, a.Steps))
                .Take(62)
                .ToListAsync(cancellationToken);
        }

        DepartmentJoined? departmentJoined = null;
        if (challenge.Kind == ChallengeKind.DepartmentRace)
        {
            var joined = await db.Set<ChallengeParticipant>().CountAsync(p => p.ChallengeId == id && p.DepartmentId == viewer.DepartmentId, cancellationToken);
            var members = await db.Accounts.CountAsync(a => db.Employees.Any(e => e.Id == a.EmployeeId && e.DepartmentId == viewer.DepartmentId), cancellationToken);
            departmentJoined = new DepartmentJoined(joined, Math.Max(members, joined));
        }

        return new ChallengeDetail(
            summary,
            standings,
            challenge.Kind == ChallengeKind.TeamGoal ? challenge.Route : [],
            whoIsIn,
            myDays,
            departmentJoined,
            challenge.Rules);
    }

    /// <summary>Joining takes the entry coins in the same transaction. Joining twice is a no-op.</summary>
    public async Task<ParticipationResult> JoinAsync(Guid me, Guid id, bool arabic, CancellationToken cancellationToken)
    {
        await ledger.RunAsync(
            async ct =>
            {
                var challenge = await FindAsync(id, ct);
                if (challenge.IsOver(Today()))
                {
                    throw AppException.Conflict(AppConstants.ErrorCodes.Closed);
                }

                await ledger.LockAsync([me], ct);
                if (await db.Set<ChallengeParticipant>().AnyAsync(p => p.ChallengeId == id && p.EmployeeId == me, ct))
                {
                    return true;
                }

                var departmentId = await db.Employees.Where(e => e.Id == me).Select(e => e.DepartmentId).FirstAsync(ct);
                var participant = ChallengeParticipant.Create(id, me, departmentId, clock.GetUtcNow());
                db.Add(participant);
                if (challenge.EntryCoins > 0)
                {
                    await ledger.PostAsync(me, new CoinPosting(CoinEntryKind.ChallengeEntry, -challenge.EntryCoins, EntryRef(participant), challenge.TitleEn), ct);
                }

                return true;
            },
            cancellationToken);
        return await ParticipationAsync(me, id, arabic, cancellationToken);
    }

    /// <summary>Leaving refunds the entry coins only before the start.</summary>
    public async Task<ParticipationResult> LeaveAsync(Guid me, Guid id, bool arabic, CancellationToken cancellationToken)
    {
        await ledger.RunAsync(
            async ct =>
            {
                var challenge = await FindAsync(id, ct);
                var today = Today();
                if (challenge.IsOver(today))
                {
                    throw AppException.Conflict(AppConstants.ErrorCodes.Closed);
                }

                await ledger.LockAsync([me], ct);
                var participant = await db.Set<ChallengeParticipant>().FirstOrDefaultAsync(p => p.ChallengeId == id && p.EmployeeId == me, ct);
                if (participant is null)
                {
                    return true;
                }

                var reference = EntryRef(participant);
                if (today < challenge.StartsOn && await ledger.HasRefAsync(me, CoinEntryKind.ChallengeEntry, reference, ct))
                {
                    await ledger.PostAsync(me, new CoinPosting(CoinEntryKind.ChallengeRefund, challenge.EntryCoins, reference, challenge.TitleEn), ct);
                }

                db.Remove(participant);
                return true;
            },
            cancellationToken);
        return await ParticipationAsync(me, id, arabic, cancellationToken);
    }

    public async Task<ChallengeSummary> SetReminderAsync(Guid me, Guid id, bool on, bool arabic, CancellationToken cancellationToken)
    {
        var today = Today();
        var challenge = await FindAsync(id, cancellationToken);
        if (challenge.Status(today) != "upcoming")
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.Closed);
        }

        var existing = await db.Set<ChallengeReminder>().FirstOrDefaultAsync(r => r.ChallengeId == id && r.EmployeeId == me, cancellationToken);
        if (on && existing is null)
        {
            db.Add(new ChallengeReminder { ChallengeId = id, EmployeeId = me });
        }
        else if (!on && existing is not null)
        {
            db.Remove(existing);
        }

        await db.SaveChangesAsync(cancellationToken);
        return await SummaryAsync(challenge, await ViewerAsync(me, cancellationToken), arabic, today, cancellationToken);
    }

    public async Task<ParticipantPage> ParticipantsAsync(Guid me, Guid id, string? query, string? cursor, int limit, CancellationToken cancellationToken)
    {
        await FindAsync(id, cancellationToken);
        limit = Math.Clamp(limit, 1, 100);
        var rows = Visible(id, me);
        if (!string.IsNullOrWhiteSpace(query))
        {
            var pattern = $"%{LikeHelper.Escape(query.Trim()[..Math.Min(60, query.Trim().Length)])}%";
            rows = rows.Where(p => EF.Functions.ILike(p.FullName, pattern, LikeHelper.EscapeCharacter)
                || EF.Functions.ILike(p.DepartmentName, pattern, LikeHelper.EscapeCharacter));
        }

        var offset = int.TryParse(cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var o) ? o : 0;
        var total = await rows.CountAsync(cancellationToken);
        var page = await rows.OrderByDescending(p => p.Steps).ThenBy(p => p.FullName).ThenBy(p => p.EmployeeId)
            .Skip(offset).Take(limit)
            .ToListAsync(cancellationToken);
        var people = page.Select(p => new Participant(p.EmployeeId.ToString(), p.FullName, p.DepartmentName, p.Steps, p.EmployeeId == me)).ToList();
        var next = offset + limit < total ? (offset + limit).ToString(CultureInfo.InvariantCulture) : null;
        return new ParticipantPage(people, next, total);
    }

    internal static string EntryRef(ChallengeParticipant participant) => $"challenge:{participant.ChallengeId}:{participant.Id}";

    private async Task<ParticipationResult> ParticipationAsync(Guid me, Guid id, bool arabic, CancellationToken cancellationToken)
    {
        db.ChangeTracker.Clear();
        var challenge = await FindAsync(id, cancellationToken);
        var summary = await SummaryAsync(challenge, await ViewerAsync(me, cancellationToken), arabic, Today(), cancellationToken);
        return new ParticipationResult(summary, await ledger.BalanceAsync(me, cancellationToken));
    }

    private async Task<ChallengeSummary> SummaryAsync(Challenge c, Viewer viewer, bool arabic, DateOnly today, CancellationToken cancellationToken)
    {
        var participants = db.Set<ChallengeParticipant>().AsNoTracking().Where(p => p.ChallengeId == c.Id);
        var mine = await participants.FirstOrDefaultAsync(p => p.EmployeeId == viewer.Id, cancellationToken);
        var reminder = await db.Set<ChallengeReminder>().AnyAsync(r => r.ChallengeId == c.Id && r.EmployeeId == viewer.Id, cancellationToken);
        var count = await participants.CountAsync(cancellationToken);
        var preview = await Visible(c.Id, viewer.Id)
            .OrderByDescending(p => p.JoinedAt)
            .Select(p => new ChallengePerson(p.EmployeeId.ToString(), p.FullName))
            .Take(3)
            .ToListAsync(cancellationToken);

        var status = c.Status(today);
        var standings = c.Kind == ChallengeKind.PersonalGoal ? [] : await StandingsAsync(c.Id, cancellationToken);
        var finished = status == "finished";
        ChallengeResult? result = finished && mine is not null
            ? new ChallengeResult(mine.Place, c.Kind == ChallengeKind.PersonalGoal || standings.Count == 0 ? null : standings.Count, mine.Reached)
            : null;

        return new ChallengeSummary(
            c.Id.ToString(),
            c.Kind,
            status,
            arabic ? c.TitleAr : c.TitleEn,
            c.StartsOn,
            c.EndsOn,
            new Emblem(c.Theme, c.Icon, c.EmblemText),
            mine is not null,
            reminder,
            count,
            preview,
            Progress(c, viewer, mine, standings),
            result,
            c.Unlock,
            c.EntryCoins,
            c.Rewards,
            finished && mine is not null ? mine.CoinsEarned ?? 0 : null);
    }

    private static ChallengeProgress Progress(Challenge c, Viewer viewer, ChallengeParticipant? mine, List<StandingRow> standings)
    {
        switch (c.Kind)
        {
            case ChallengeKind.DepartmentRace:
                var my = standings.FirstOrDefault(s => s.DepartmentId == viewer.DepartmentId);
                if (my is null)
                {
                    return new RaceProgress(null, null);
                }

                var ahead = standings.FirstOrDefault(s => s.Rank == my.Rank - 1);
                return new RaceProgress(
                    new MyRaceDepartment(my.DepartmentId.ToString(), my.Name, DepartmentNames.Initials(my.Name), my.Rank, standings.Count, my.Value),
                    ahead is null ? null : new AheadDepartment(ahead.Name, Math.Round(ahead.Value - my.Value, 1)));
            case ChallengeKind.TeamGoal:
                var doneKm = Math.Round(standings.Sum(s => s.Value), 1);
                var next = c.Route.FirstOrDefault(s => s.Km > doneKm);
                return new TeamProgress(doneKm, c.TargetKm ?? 1, next is null ? null : new NextStop(next.Name, next.Km));
            default:
                return new PersonalProgress(mine?.Steps ?? 0, c.TargetSteps ?? 1);
        }
    }

    private Task<List<StandingRow>> StandingsAsync(Guid challengeId, CancellationToken cancellationToken) =>
        (from s in db.Set<ChallengeStanding>().AsNoTracking()
         where s.ChallengeId == challengeId
         join d in db.Departments on s.DepartmentId equals d.Id
         where !d.IsHidden
         orderby s.Rank
         select new StandingRow { DepartmentId = s.DepartmentId, Name = d.Name, Rank = s.Rank, Value = s.Value })
        .ToListAsync(cancellationToken);

    /// <summary>Participants who may be listed: everyone who doesn't hide their steps, plus the viewer.</summary>
    private IQueryable<ListedParticipant> Visible(Guid challengeId, Guid me) =>
        from p in db.Set<ChallengeParticipant>().AsNoTracking()
        where p.ChallengeId == challengeId
        where p.EmployeeId == me || !db.Set<EmployeeProfile>().Any(x => x.EmployeeId == p.EmployeeId && x.HideSteps)
        join e in db.Employees on p.EmployeeId equals e.Id
        where p.EmployeeId == me || !e.Department.IsHidden
        select new ListedParticipant
        {
            EmployeeId = p.EmployeeId,
            FullName = e.FullName,
            DepartmentName = e.Department.Name,
            Steps = p.Steps,
            JoinedAt = p.JoinedAt,
        };

    private async Task<Challenge> FindAsync(Guid id, CancellationToken cancellationToken) =>
        await db.Set<Challenge>().FirstOrDefaultAsync(c => c.Id == id, cancellationToken)
        ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);

    private async Task<Viewer> ViewerAsync(Guid me, CancellationToken cancellationToken) =>
        new(me, await db.Employees.Where(e => e.Id == me).Select(e => e.DepartmentId).FirstAsync(cancellationToken));

    private DateOnly Today() => QatarTimeHelper.ToQatarDate(clock.GetUtcNow());

    private sealed record Viewer(Guid Id, Guid DepartmentId);

    private sealed class ListedParticipant
    {
        public required Guid EmployeeId { get; init; }

        public required string FullName { get; init; }

        public required string DepartmentName { get; init; }

        public required int Steps { get; init; }

        public required DateTimeOffset JoinedAt { get; init; }
    }

    private sealed class StandingRow
    {
        public required Guid DepartmentId { get; init; }

        public required string Name { get; init; }

        public required int Rank { get; init; }

        public required double Value { get; init; }

        public Standing ToDto(Guid myDepartmentId) =>
            new(Rank, DepartmentId.ToString(), Name, DepartmentNames.Initials(Name), Value, DepartmentId == myDepartmentId);
    }
}
