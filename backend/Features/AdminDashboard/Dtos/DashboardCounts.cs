namespace CgbSteps.Api.Features.AdminDashboard.Dtos;

public sealed record DashboardCounts(
    int Employees,
    int Accounts,
    int SyncedToday,
    long StepsToday,
    int FlaggedDays,
    int ActiveChallenges,
    int KudosThisWeek,
    int OpenKudosReports,
    int OpenSupportReports);

/// <summary>Steps synced across the company on one day (flagged days left out).</summary>
public sealed record DailyTotal(DateOnly Date, long Steps, int People);

/// <summary>A department's average steps per person per synced day.</summary>
public sealed record DepartmentAverage(string Id, string Name, int AverageSteps);

public sealed record DashboardTrends(IReadOnlyList<DailyTotal> Days, IReadOnlyList<DepartmentAverage> Departments);
