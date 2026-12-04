namespace CgbSteps.Api.Features.Coins.Entities;

/// <summary>Sent to the app in camelCase; the app words each kind in the employee's language.</summary>
public enum CoinEntryKind
{
    ChallengeEntry,
    ChallengeReward,
    ChallengeGoal,
    ChallengeRefund,
    KudosReceived,
    KudosGiven,
    DailyGoal,
    Streak,
    Badge,
}
