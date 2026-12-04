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
