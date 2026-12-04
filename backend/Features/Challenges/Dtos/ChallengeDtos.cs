using System.Text.Json.Serialization;
using CgbSteps.Api.Features.Challenges.Entities;

namespace CgbSteps.Api.Features.Challenges.Dtos;

public sealed record Emblem(string Theme, string Icon, string? Text);

public sealed record ChallengePerson(string Id, string FullName);

[JsonPolymorphic(TypeDiscriminatorPropertyName = "kind")]
[JsonDerivedType(typeof(RaceProgress), "departmentRace")]
[JsonDerivedType(typeof(TeamProgress), "teamGoal")]
[JsonDerivedType(typeof(PersonalProgress), "personalGoal")]
public abstract record ChallengeProgress;

public sealed record MyRaceDepartment(string Id, string Name, string ShortName, int Rank, int Total, double AverageSteps);

public sealed record AheadDepartment(string Name, double Gap);

public sealed record RaceProgress(MyRaceDepartment? MyDepartment, AheadDepartment? Ahead) : ChallengeProgress;

public sealed record NextStop(string Name, double Km);

public sealed record TeamProgress(double DoneKm, double TargetKm, NextStop? NextStop) : ChallengeProgress;

public sealed record PersonalProgress(int Steps, int TargetSteps) : ChallengeProgress;

public sealed record ChallengeResult(int? Place, int? Total, bool Reached);

public sealed record ChallengeSummary(
    string Id,
    ChallengeKind Kind,
    string Status,
    string Title,
    DateOnly StartsOn,
    DateOnly EndsOn,
    Emblem Emblem,
    bool Joined,
    bool Reminder,
    int ParticipantCount,
    IReadOnlyList<ChallengePerson> ParticipantPreview,
    ChallengeProgress Progress,
    ChallengeResult? Result,
    string? Unlock,
    int EntryCoins,
    IReadOnlyList<CoinReward> Rewards,
    int? CoinsEarned);

public sealed record ChallengeList(IReadOnlyList<ChallengeSummary> Challenges, int CoinBalance, DateTimeOffset UpdatedAt);

public sealed record ParticipationResult(ChallengeSummary Challenge, int CoinBalance);

public sealed record Participant(string Id, string FullName, string DepartmentName, int? Steps, bool IsMe);

public sealed record ParticipantPage(IReadOnlyList<Participant> People, string? NextCursor, int Total);

public sealed record Standing(int Rank, string DepartmentId, string Name, string ShortName, double Value, bool IsMine);

public sealed record WhoIsIn(string Id, string FullName, string DepartmentName);

public sealed record MyDay(DateOnly Date, int Steps);

public sealed record DepartmentJoined(int Joined, int Members);

public sealed record ChallengeDetail(
    ChallengeSummary Challenge,
    IReadOnlyList<Standing> Standings,
    IReadOnlyList<RouteStop> Route,
    IReadOnlyList<WhoIsIn> WhoIsIn,
    IReadOnlyList<MyDay> MyDays,
    DepartmentJoined? MyDepartmentJoined,
    IReadOnlyList<string> Rules);

public sealed record ReminderRequest(bool On);
