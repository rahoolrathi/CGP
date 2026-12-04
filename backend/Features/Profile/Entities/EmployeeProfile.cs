namespace CgbSteps.Api.Features.Profile.Entities;

/// <summary>Optional details and settings the employee sets themself. Health fields are private to them.</summary>
public sealed class EmployeeProfile
{
    public const int DefaultDailyGoal = 10_000;

    private EmployeeProfile()
    {
    }

    public Guid EmployeeId { get; private set; }

    public string? Nationality { get; private set; }

    public DateOnly? DateOfBirth { get; private set; }

    public string? Gender { get; private set; }

    public int? HeightCm { get; private set; }

    public double? WeightKg { get; private set; }

    public string? ActivityLevel { get; private set; }

    public List<string> Interests { get; private set; } = [];

    public int DailyGoal { get; private set; } = DefaultDailyGoal;

    /// <summary>Rankings and kudos never show this employee's step counts.</summary>
    public bool HideSteps { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static EmployeeProfile Create(Guid employeeId) => new() { EmployeeId = employeeId };

    public void UpdateDetails(string? nationality, DateOnly? dateOfBirth, string? gender, int? heightCm, double? weightKg, string? activityLevel, List<string> interests, DateTimeOffset now)
    {
        Nationality = nationality;
        DateOfBirth = dateOfBirth;
        Gender = gender;
        HeightCm = heightCm;
        WeightKg = weightKg;
        ActivityLevel = activityLevel;
        Interests = interests;
        UpdatedAt = now;
    }

    public void UpdateSettings(int? dailyGoal, bool? hideSteps, DateTimeOffset now)
    {
        DailyGoal = dailyGoal ?? DailyGoal;
        HideSteps = hideSteps ?? HideSteps;
        UpdatedAt = now;
    }
}
