using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Coins.Dtos;

public sealed record CoinSettingsDto(
    [Range(0, 1_000)] int DailyGoalReward,
    [Range(0, 10_000)] int DailyGiftCap,
    [Range(1, 20)] int MaxGiftRecipients,
    [Range(0, 10_000)] int Streak7Reward,
    [Range(0, 10_000)] int Streak15Reward,
    [Range(0, 10_000)] int Streak30Reward);
