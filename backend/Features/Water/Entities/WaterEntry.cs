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
}
