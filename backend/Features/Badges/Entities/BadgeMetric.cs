namespace CgbSteps.Api.Features.Badges.Entities;

/// <summary>What a badge counts. Each feature reports the metrics it owns through IBadgeMetricSource.</summary>
public enum BadgeMetric
{
    TenKDays,
    TotalSteps,
    EarlyMornings,
    BestStreak,
    ChallengesFinished,
    ChallengePodiums,
    ChallengeWins,
    DepartmentRaces,
    KudosSent,
    GiftsSent,
    KudosReceived,
}
