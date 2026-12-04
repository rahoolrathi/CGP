using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Activity.Dtos;
using CgbSteps.Api.Features.Activity.Entities;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Coins.Interfaces;
using CgbSteps.Api.Features.History.Dtos;
using CgbSteps.Api.Features.History.Helpers;
using CgbSteps.Api.Features.Profile.Entities;
using Microsoft.EntityFrameworkCore;
using Day = CgbSteps.Api.Features.History.Helpers.StreakCalculator.Day;

namespace CgbSteps.Api.Features.History.Services;

public sealed class HistoryService(AppDbContext db, ICoinLedger ledger, TimeProvider clock)
{
    public const int MaxDaysPerCall = 62;

    public async Task<HistorySummary> SummaryAsync(Guid employeeId, CancellationToken cancellationToken)
    {
        var today = Today();
        var days = await DaysAsync(employeeId, cancellationToken);
        var goal = await GoalAsync(employeeId, cancellationToken);
        return new HistorySummary(
            today,
            days.Count > 0 ? days.Keys.Min() : today,
            new MetricGoals(goal, 7.5, 60, 400),
            await ledger.BalanceAsync(employeeId, cancellationToken),
            await StreakAsync(employeeId, days, goal, today, cancellationToken));
    }

    public async Task<IReadOnlyList<ActivityDayResponse>> DaysAsync(Guid employeeId, DateOnly from, DateOnly to, CancellationToken cancellationToken)
    {
        if (from > to || to.DayNumber - from.DayNumber >= MaxDaysPerCall)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.ActivityDateOutOfRange);
        }

        return await db.DailyActivities.AsNoTracking()
            .Where(a => a.EmployeeId == employeeId && a.Date >= from && a.Date <= to)
            .OrderBy(a => a.Date)
            .Select(a => new ActivityDayResponse(a.Date, a.Steps, a.DistanceMeters, a.ActiveMinutes, a.CaloriesKcal, a.IsFlagged))
            .ToListAsync(cancellationToken);
    }

    public async Task<CollectResult> CollectAsync(Guid employeeId, int milestoneDays, CancellationToken cancellationToken)
    {
        var today = Today();
        var days = await DaysAsync(employeeId, cancellationToken);
        var goal = await GoalAsync(employeeId, cancellationToken);
        var settings = await ledger.SettingsAsync(cancellationToken);
        var (current, start) = StreakCalculator.Current(days, today, goal);

        var reward = settings.StreakRewards().FirstOrDefault(r => r.Days == milestoneDays);
        if (reward.Days == 0 || current < milestoneDays || start is null)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.NotReady);
        }

        var reference = StreakCalculator.RewardRef(milestoneDays, start.Value);
        await ledger.RunAsync(
            async ct =>
            {
                if (await ledger.HasRefAsync(employeeId, CoinEntryKind.Streak, reference, ct))
                {
                    throw AppException.Conflict(AppConstants.ErrorCodes.AlreadyCollected);
                }

                if (reward.Reward > 0)
                {
                    await ledger.PostAsync(employeeId, new CoinPosting(CoinEntryKind.Streak, reward.Reward, reference, Days: milestoneDays), ct);
                }

                return true;
            },
            cancellationToken);

        return new CollectResult(
            await ledger.BalanceAsync(employeeId, cancellationToken),
            await StreakAsync(employeeId, days, goal, today, cancellationToken));
    }

    private async Task<StreakSummary> StreakAsync(Guid employeeId, Dictionary<DateOnly, Day> days, int goal, DateOnly today, CancellationToken cancellationToken)
    {
        var (current, start) = StreakCalculator.Current(days, today, goal);
        var settings = await ledger.SettingsAsync(cancellationToken);
        var refs = start is { } s ? settings.StreakRewards().Select(r => StreakCalculator.RewardRef(r.Days, s)).ToList() : [];
        var collected = await db.Set<CoinLedgerEntry>()
            .Where(e => e.EmployeeId == employeeId && e.Kind == CoinEntryKind.Streak && refs.Contains(e.Ref!))
            .Select(e => e.Ref)
            .ToListAsync(cancellationToken);

        var milestones = settings.StreakRewards()
            .Select(r => new StreakMilestone(
                r.Days,
                r.Reward,
                start is { } runStart && collected.Contains(StreakCalculator.RewardRef(r.Days, runStart)) ? "collected"
                    : current >= r.Days ? "ready" : "locked"))
            .ToList();

        var lastSeven = Enumerable.Range(0, 7)
            .Select(i => today.AddDays(i - 6))
            .Select(d => new StreakDay(d, StreakCalculator.Reached(days.TryGetValue(d, out var day) ? day : null, goal)))
            .ToList();

        return new StreakSummary(current, Math.Max(StreakCalculator.Best(days.Values, goal), current), lastSeven, milestones);
    }

    private Task<Dictionary<DateOnly, Day>> DaysAsync(Guid employeeId, CancellationToken cancellationToken) =>
        db.DailyActivities.AsNoTracking()
            .Where(a => a.EmployeeId == employeeId)
            .Select(a => new Day(a.Date, a.Steps, a.IsFlagged))
            .ToDictionaryAsync(d => d.Date, cancellationToken);

    private async Task<int> GoalAsync(Guid employeeId, CancellationToken cancellationToken) =>
        await db.Set<EmployeeProfile>().Where(p => p.EmployeeId == employeeId).Select(p => (int?)p.DailyGoal).FirstOrDefaultAsync(cancellationToken)
        ?? EmployeeProfile.DefaultDailyGoal;

    private DateOnly Today() => QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
}
