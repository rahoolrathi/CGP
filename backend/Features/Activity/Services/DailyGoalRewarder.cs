using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Coins.Interfaces;
using CgbSteps.Api.Features.Profile.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Activity.Services;

/// <summary>Pays the daily-goal coins once per day that reached the goal (and isn't flagged).</summary>
public sealed class DailyGoalRewarder(AppDbContext db, ICoinLedger ledger)
{
    public async Task AwardAsync(Guid employeeId, IReadOnlyCollection<DateOnly> dates, CancellationToken cancellationToken)
    {
        var settings = await ledger.SettingsAsync(cancellationToken);
        if (settings.DailyGoalReward <= 0)
        {
            return;
        }

        var goal = await db.Set<EmployeeProfile>().Where(p => p.EmployeeId == employeeId).Select(p => (int?)p.DailyGoal).FirstOrDefaultAsync(cancellationToken)
            ?? EmployeeProfile.DefaultDailyGoal;
        var reached = await db.DailyActivities.AsNoTracking()
            .Where(a => a.EmployeeId == employeeId && dates.Contains(a.Date) && !a.IsFlagged && a.Steps >= goal)
            .Select(a => a.Date)
            .ToListAsync(cancellationToken);
        var refs = reached.Select(Ref).ToList();
        if (refs.Count == 0)
        {
            return;
        }

        await ledger.RunAsync(
            async ct =>
            {
                await ledger.LockAsync([employeeId], ct);
                var paid = await db.Set<CoinLedgerEntry>()
                    .Where(e => e.EmployeeId == employeeId && e.Kind == CoinEntryKind.DailyGoal && refs.Contains(e.Ref!))
                    .Select(e => e.Ref)
                    .ToListAsync(ct);
                foreach (var date in reached.Where(d => !paid.Contains(Ref(d))).Order())
                {
                    await ledger.PostAsync(employeeId, new CoinPosting(CoinEntryKind.DailyGoal, settings.DailyGoalReward, Ref(date)), ct);
                }

                return true;
            },
            cancellationToken);
    }

    private static string Ref(DateOnly date) => $"dailyGoal:{date:yyyy-MM-dd}";
}
