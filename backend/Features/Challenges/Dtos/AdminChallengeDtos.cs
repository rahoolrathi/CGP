using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Challenges.Entities;

namespace CgbSteps.Api.Features.Challenges.Dtos;

public sealed record ChallengeRequest(
    ChallengeKind Kind,
    [Required, StringLength(80, MinimumLength = 3)] string TitleEn,
    [Required, StringLength(80, MinimumLength = 3)] string TitleAr,
    DateOnly StartsOn,
    DateOnly EndsOn,
    [RegularExpression("^(maroon|teal|gold)$")] string Theme,
    [RegularExpression("^(flag|mapPin|zap|trophy|star|footprints)$")] string Icon,
    [StringLength(3, MinimumLength = 1)] string? EmblemText,
    [Range(1_000, 10_000_000)] int? TargetSteps,
    [Range(1, 100_000)] double? TargetKm,
    [MaxLength(20)] IReadOnlyList<RouteStop>? Route,
    [MaxLength(4)] IReadOnlyList<CoinReward>? Rewards,
    [MaxLength(7)] IReadOnlyList<string>? Rules,
    [StringLength(80)] string? Unlock,
    [Range(0, 10_000)] int EntryCoins);

public sealed record AdminChallengeResponse(
    string Id,
    ChallengeKind Kind,
    string TitleEn,
    string TitleAr,
    DateOnly StartsOn,
    DateOnly EndsOn,
    string Status,
    string Theme,
    string Icon,
    string? EmblemText,
    int? TargetSteps,
    double? TargetKm,
    IReadOnlyList<RouteStop> Route,
    IReadOnlyList<CoinReward> Rewards,
    IReadOnlyList<string> Rules,
    string? Unlock,
    int EntryCoins,
    int ParticipantCount,
    bool Settled);
