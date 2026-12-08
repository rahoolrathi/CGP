namespace CgbSteps.Api.Features.Calories.Entities;

public enum CalorieKind
{
    Drink,
    Snack,
    Meal,
    Other,
}

/// <summary>Food or drink the employee logged by hand.</summary>
public sealed class CalorieEntry
{
    public const int MaxNameLength = 60;

    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid EmployeeId { get; set; }

    /// <summary>Qatar day it counts for.</summary>
    public DateOnly Date { get; set; }

    public int Kcal { get; set; }

    public CalorieKind Kind { get; set; }

    /// <summary>What it was, e.g. "Chicken machboos"; optional, at most <see cref="MaxNameLength"/> characters.</summary>
    public string? Name { get; set; }

    public DateTimeOffset At { get; set; }
}

public sealed class CalorieSettings
{
    public const int DefaultGoalKcal = 2_200;

    public Guid EmployeeId { get; set; }

    public int GoalKcal { get; set; } = DefaultGoalKcal;

    public bool Reminders { get; set; } = true;

    /// <summary>Minutes after midnight, Qatar time. Default: breakfast 08:00, lunch 13:00, dinner 19:30.</summary>
    public int[] ReminderMinutes { get; set; } = [.. DefaultReminderMinutes];

    public static readonly int[] DefaultReminderMinutes = [480, 780, 1170];
}
