namespace CgbSteps.Api.Features.History.Helpers;

/// <summary>Streak rules, the same as the mobile app (features/history/data/logic.ts).</summary>
public static class StreakCalculator
{
    public readonly record struct Day(DateOnly Date, int Steps, bool IsFlagged);

    public static bool Reached(Day? day, int goal) => day is { IsFlagged: false } d && d.Steps >= goal;

    /// <summary>Days in a row that reached the goal, ending today, or yesterday if today isn't reached yet.</summary>
    public static (int Count, DateOnly? Start) Current(IReadOnlyDictionary<DateOnly, Day> byDate, DateOnly today, int goal)
    {
        var day = Reached(Get(byDate, today), goal) ? today : today.AddDays(-1);
        var count = 0;
        while (Reached(Get(byDate, day), goal))
        {
            count++;
            day = day.AddDays(-1);
        }

        return (count, count > 0 ? day.AddDays(1) : null);
    }

    public static int Best(IEnumerable<Day> days, int goal)
    {
        int best = 0, run = 0;
        DateOnly? previous = null;
        foreach (var day in days.OrderBy(d => d.Date))
        {
            var continues = previous is { } p && p.AddDays(1) == day.Date;
            run = Reached(day, goal) ? (continues ? run + 1 : 1) : 0;
            best = Math.Max(best, run);
            previous = day.Date;
        }

        return best;
    }

    public static string RewardRef(int days, DateOnly runStart) => $"streak:{days}:{runStart:yyyy-MM-dd}";

    private static Day? Get(IReadOnlyDictionary<DateOnly, Day> byDate, DateOnly date) =>
        byDate.TryGetValue(date, out var day) ? day : null;
}
