namespace CgbSteps.Api.Features.Coins.Entities;

/// <summary>Admin-set coin rules. There is one row.</summary>
public sealed class CoinSettings
{
    public const int SingletonId = 1;

    public int Id { get; private set; } = SingletonId;

    /// <summary>Coins for reaching the daily step goal.</summary>
    public int DailyGoalReward { get; private set; } = 5;

    /// <summary>Most coins one employee can give in kudos gifts per Qatar day.</summary>
    public int DailyGiftCap { get; private set; } = 50;

    public int MaxGiftRecipients { get; private set; } = 5;

    public int Streak7Reward { get; private set; } = 20;

    public int Streak15Reward { get; private set; } = 50;

    public int Streak30Reward { get; private set; } = 100;

    public DateTimeOffset UpdatedAt { get; private set; }

    public void Update(int dailyGoalReward, int dailyGiftCap, int maxGiftRecipients, int streak7, int streak15, int streak30, DateTimeOffset now)
    {
        DailyGoalReward = dailyGoalReward;
        DailyGiftCap = dailyGiftCap;
        MaxGiftRecipients = maxGiftRecipients;
        Streak7Reward = streak7;
        Streak15Reward = streak15;
        Streak30Reward = streak30;
        UpdatedAt = now;
    }

    public IReadOnlyList<(int Days, int Reward)> StreakRewards() =>
        [(7, Streak7Reward), (15, Streak15Reward), (30, Streak30Reward)];
}
