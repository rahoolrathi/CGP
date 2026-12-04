using CgbSteps.Api.Common.Helpers;

namespace CgbSteps.Api.Features.Rankings.Services;

public static class RankingPeriods
{
    public const string Today = "today";
    public const string Week = "week";
    public const string Month = "month";

    public static readonly string[] All = [Today, Week, Month];

    /// <summary>First Qatar day of the period. Weeks start on Sunday, as in the app.</summary>
    public static DateOnly Start(string period, DateOnly today) => period switch
    {
        Today => today,
        Week => today.AddDays(-(int)today.DayOfWeek),
        _ => new DateOnly(today.Year, today.Month, 1),
    };

    public static DateOnly QatarToday(DateTimeOffset now) => QatarTimeHelper.ToQatarDate(now);
}
