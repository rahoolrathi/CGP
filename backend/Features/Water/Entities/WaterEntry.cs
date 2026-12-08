namespace CgbSteps.Api.Features.Water.Entities;

public sealed class WaterEntry
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid EmployeeId { get; set; }

    /// <summary>Qatar day it counts for.</summary>
    public DateOnly Date { get; set; }

    public int Ml { get; set; }

    public DateTimeOffset At { get; set; }
}

public sealed class WaterSettings
{
    public const int DefaultGoalMl = 2_500;

    public Guid EmployeeId { get; set; }

    public int GoalMl { get; set; } = DefaultGoalMl;

    public bool Reminders { get; set; } = true;

    /// <summary>Minutes after midnight, Qatar time. Default: every two hours from 10:00 to 20:00.</summary>
    public int[] ReminderMinutes { get; set; } = [.. DefaultReminderMinutes];

    public static readonly int[] DefaultReminderMinutes = [600, 720, 840, 960, 1080, 1200];
}
