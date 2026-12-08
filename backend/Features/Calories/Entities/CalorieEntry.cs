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
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid EmployeeId { get; set; }

    /// <summary>Qatar day it counts for.</summary>
    public DateOnly Date { get; set; }

    public int Kcal { get; set; }

    public CalorieKind Kind { get; set; }

    public DateTimeOffset At { get; set; }
}

public sealed class CalorieSettings
{
    public const int DefaultGoalKcal = 2_200;

    public Guid EmployeeId { get; set; }

    public int GoalKcal { get; set; } = DefaultGoalKcal;

    public bool Reminders { get; set; } = true;
}
