using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Challenges.Entities;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Coins.Interfaces;
using CgbSteps.Api.Features.Notifications.Entities;
using CgbSteps.Api.Features.Notifications.Services;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Challenges.Services;

/// <summary>
/// Run by the job: sends start reminders, recounts steps and standings, and once a challenge
/// is over fixes the places and pays the rewards (each payment is idempotent by its ledger ref).
/// </summary>
public sealed class ChallengeRefresher(
    AppDbContext db,
    ICoinLedger ledger,
    NotificationService notifications,
    IRealtime realtime,
    TimeProvider clock)
{
    public const string UpdatedEvent = "challenge.updated";

    public async Task RefreshAsync(CancellationToken cancellationToken)
    {
        var today = QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
        var open = await db.Set<Challenge>().AsNoTracking()
            .Where(c => c.SettledAt == null && (c.StartsOn <= today || c.EndedAt != null))
            .Select(c => c.Id)
            .ToListAsync(cancellationToken);
        foreach (var id in open)
        {
            await RefreshOneAsync(id, today, cancellationToken);
        }
    }

    private async Task RefreshOneAsync(Guid id, DateOnly today, CancellationToken cancellationToken)
    {
        db.ChangeTracker.Clear();
        var challenge = await db.Set<Challenge>().FirstAsync(c => c.Id == id, cancellationToken);
        var now = clock.GetUtcNow();

        if (challenge.StartNotifiedAt is null)
        {
            var waiting = await db.Set<ChallengeReminder>().Where(r => r.ChallengeId == id).Select(r => r.EmployeeId).ToListAsync(cancellationToken);
            challenge.MarkStartNotified(now);
            await db.SaveChangesAsync(cancellationToken);
            await notifications.NotifyAsync(waiting, NotificationType.ChallengeNew, TitleParams(challenge), new NotificationExtras(TargetId: id.ToString()), cancellationToken);
        }

        var participants = await db.Set<ChallengeParticipant>().Where(p => p.ChallengeId == id).ToListAsync(cancellationToken);
        var ids = participants.Select(p => p.EmployeeId).ToList();
        var last = challenge.LastCountedDay(today);
        var steps = await db.DailyActivities.AsNoTracking()
            .Where(a => ids.Contains(a.EmployeeId) && !a.IsFlagged && a.Date >= challenge.StartsOn && a.Date <= last)
            .GroupBy(a => a.EmployeeId)
            .Select(g => new { EmployeeId = g.Key, Steps = g.Sum(a => a.Steps) })
            .ToDictionaryAsync(x => x.EmployeeId, x => x.Steps, cancellationToken);
        foreach (var p in participants)
        {
            p.SetSteps(steps.GetValueOrDefault(p.EmployeeId));
        }

        var moved = challenge.Kind == ChallengeKind.PersonalGoal ? [] : await WriteStandingsAsync(challenge, participants, cancellationToken);
        challenge.MarkStandingsUpdated(now);
        await db.SaveChangesAsync(cancellationToken);

        var over = challenge.IsOver(today);
        foreach (var (departmentId, rank) in over ? Enumerable.Empty<(Guid, int)>() : moved)
        {
            var members = participants.Where(p => p.DepartmentId == departmentId).Select(p => p.EmployeeId).ToList();
            await notifications.NotifyAsync(members, NotificationType.ChallengeRank, await RankParamsAsync(departmentId, rank, cancellationToken), new NotificationExtras(TargetId: id.ToString()), cancellationToken);
        }

        if (over)
        {
            await SettleAsync(challenge, participants, cancellationToken);
        }

        await realtime.SendToAllAsync(UpdatedEvent, new { id = id.ToString() }, cancellationToken);
    }

    /// <summary>Rewrites the department standings and returns departments that moved up.</summary>
    private async Task<List<(Guid DepartmentId, int Rank)>> WriteStandingsAsync(Challenge challenge, List<ChallengeParticipant> participants, CancellationToken cancellationToken)
    {
        var race = challenge.Kind == ChallengeKind.DepartmentRace;
        var rows = participants.GroupBy(p => p.DepartmentId)
            .Select(g => new ChallengeStanding
            {
                ChallengeId = challenge.Id,
                DepartmentId = g.Key,
                Joined = g.Count(),
                Value = race
                    ? Math.Round(g.Average(p => (double)p.Steps), 0)
                    : Math.Round(g.Sum(p => (double)p.Steps) / ChallengeService.StepsPerKm, 1),
            })
            .OrderByDescending(s => s.Value).ThenBy(s => s.DepartmentId)
            .ToList();
        for (var i = 0; i < rows.Count; i++)
        {
            rows[i].Rank = i + 1;
        }

        var previous = await db.Set<ChallengeStanding>().Where(s => s.ChallengeId == challenge.Id).ToListAsync(cancellationToken);
        var before = previous.ToDictionary(s => s.DepartmentId, s => s.Rank);
        db.RemoveRange(previous);
        await db.SaveChangesAsync(cancellationToken);
        db.AddRange(rows);

        return [.. rows.Where(r => r.Value > 0 && before.TryGetValue(r.DepartmentId, out var was) && r.Rank < was && r.Rank <= 3)
            .Select(r => (r.DepartmentId, r.Rank))];
    }

    private async Task SettleAsync(Challenge challenge, List<ChallengeParticipant> participants, CancellationToken cancellationToken)
    {
        var standings = await db.Set<ChallengeStanding>().AsNoTracking().Where(s => s.ChallengeId == challenge.Id)
            .ToDictionaryAsync(s => s.DepartmentId, s => s.Rank, cancellationToken);
        var teamReached = challenge.Kind == ChallengeKind.TeamGoal
            && participants.Sum(p => (double)p.Steps) / ChallengeService.StepsPerKm >= (challenge.TargetKm ?? double.MaxValue);
        var reference = $"challenge:{challenge.Id}";

        foreach (var p in participants)
        {
            int? place = challenge.Kind == ChallengeKind.PersonalGoal ? null : standings.GetValueOrDefault(p.DepartmentId);
            var reached = challenge.Kind switch
            {
                ChallengeKind.PersonalGoal => p.Steps >= (challenge.TargetSteps ?? int.MaxValue),
                ChallengeKind.TeamGoal => teamReached,
                _ => p.Steps > 0,
            };
            var placeCoins = place is { } pl ? challenge.Rewards.Where(r => r.Place == pl).Sum(r => r.Coins) : 0;
            var goalCoins = reached ? challenge.Rewards.Where(r => r.Place is null).Sum(r => r.Coins) : 0;

            await ledger.RunAsync(
                async ct =>
                {
                    if (placeCoins > 0 && !await ledger.HasRefAsync(p.EmployeeId, CoinEntryKind.ChallengeReward, reference, ct))
                    {
                        await ledger.PostAsync(p.EmployeeId, new CoinPosting(CoinEntryKind.ChallengeReward, placeCoins, reference, challenge.TitleEn, place), ct);
                    }

                    if (goalCoins > 0 && !await ledger.HasRefAsync(p.EmployeeId, CoinEntryKind.ChallengeGoal, reference, ct))
                    {
                        await ledger.PostAsync(p.EmployeeId, new CoinPosting(CoinEntryKind.ChallengeGoal, goalCoins, reference, challenge.TitleEn), ct);
                    }

                    return true;
                },
                cancellationToken);
            p.Settle(place, reached, placeCoins + goalCoins);
        }

        db.ChangeTracker.Clear();
        db.AttachRange(participants);
        foreach (var p in participants)
        {
            db.Entry(p).State = EntityState.Modified;
        }

        var settled = await db.Set<Challenge>().FirstAsync(c => c.Id == challenge.Id, cancellationToken);
        settled.MarkSettled(clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);

        if (challenge.Kind != ChallengeKind.PersonalGoal)
        {
            foreach (var group in participants.GroupBy(p => p.DepartmentId))
            {
                var rank = standings.GetValueOrDefault(group.Key);
                if (rank > 0)
                {
                    await notifications.NotifyAsync([.. group.Select(p => p.EmployeeId)], NotificationType.ChallengeRank, await RankParamsAsync(group.Key, rank, cancellationToken), new NotificationExtras(Coins: group.First().CoinsEarned, TargetId: challenge.Id.ToString()), cancellationToken);
                }
            }
        }
    }

    private async Task<object> RankParamsAsync(Guid departmentId, int rank, CancellationToken cancellationToken)
    {
        var name = await db.Departments.Where(d => d.Id == departmentId).Select(d => d.Name).FirstAsync(cancellationToken);
        return new { department = name, rank };
    }

    internal static object TitleParams(Challenge challenge) => new { challenge = challenge.TitleEn, challengeAr = challenge.TitleAr };
}
