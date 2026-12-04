using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Coins.Dtos;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Coins.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Coins.Services;

public sealed class WalletService(AppDbContext db, ICoinLedger ledger, TimeProvider clock)
{
    private static readonly Dictionary<string, CoinEntryKind[]> Sources = new()
    {
        ["challenges"] = [CoinEntryKind.ChallengeEntry, CoinEntryKind.ChallengeReward, CoinEntryKind.ChallengeGoal, CoinEntryKind.ChallengeRefund],
        ["kudos"] = [CoinEntryKind.KudosReceived, CoinEntryKind.KudosGiven],
        ["steps"] = [CoinEntryKind.DailyGoal, CoinEntryKind.Streak, CoinEntryKind.Badge],
    };

    public async Task<WalletPage> PageAsync(Guid employeeId, WalletQuery query, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var today = QatarTimeHelper.ToQatarDate(now);
        var (todayStart, _) = QatarTimeHelper.DayBoundsUtc(today);

        var inRange = db.Set<CoinLedgerEntry>().AsNoTracking().Where(e => e.EmployeeId == employeeId);
        var (from, to) = RangeBounds(query.Range, today);
        if (from is { } start)
        {
            inRange = inRange.Where(e => e.OccurredAt >= start);
        }

        if (to is { } end)
        {
            inRange = inRange.Where(e => e.OccurredAt < end);
        }

        if (Sources.TryGetValue(query.Source, out var kinds))
        {
            inRange = inRange.Where(e => kinds.Contains(e.Kind));
        }

        var earned = await inRange.Where(e => e.Amount > 0).SumAsync(e => e.Amount, cancellationToken);
        var spent = -await inRange.Where(e => e.Amount < 0).SumAsync(e => e.Amount, cancellationToken);

        var entries = query.Flow switch
        {
            "in" => inRange.Where(e => e.Amount > 0),
            "out" => inRange.Where(e => e.Amount < 0),
            _ => inRange,
        };
        if (long.TryParse(query.Cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var before))
        {
            entries = entries.Where(e => e.Seq < before);
        }

        var rows = await entries
            .OrderByDescending(e => e.Seq)
            .Take(query.Limit + 1)
            .ToListAsync(cancellationToken);

        var givenToday = -await db.Set<CoinLedgerEntry>()
            .Where(e => e.EmployeeId == employeeId && e.Kind == CoinEntryKind.KudosGiven && e.OccurredAt >= todayStart)
            .SumAsync(e => e.Amount, cancellationToken);
        var settings = await ledger.SettingsAsync(cancellationToken);

        var page = rows.Take(query.Limit).ToList();
        return new WalletPage(
            new WalletSummary(await ledger.BalanceAsync(employeeId, cancellationToken), settings.DailyGiftCap, givenToday, earned, spent),
            [.. page.Select(e => new CoinEntryResponse(e.Id.ToString(), e.Kind, e.Amount, e.OccurredAt, e.BalanceAfter, e.Subject, e.Place, e.Days))],
            rows.Count > query.Limit ? page[^1].Seq.ToString(CultureInfo.InvariantCulture) : null);
    }

    private static (DateTimeOffset? From, DateTimeOffset? To) RangeBounds(string range, DateOnly today)
    {
        var monthStart = new DateOnly(today.Year, today.Month, 1);
        return range switch
        {
            "week" => (QatarTimeHelper.DayBoundsUtc(today.AddDays(-6)).StartUtc, null),
            "month" => (QatarTimeHelper.DayBoundsUtc(monthStart).StartUtc, null),
            "lastMonth" => (QatarTimeHelper.DayBoundsUtc(monthStart.AddMonths(-1)).StartUtc, QatarTimeHelper.DayBoundsUtc(monthStart).StartUtc),
            _ => (null, null),
        };
    }
}
