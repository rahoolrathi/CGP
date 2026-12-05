namespace CgbSteps.Api.Features.Badges.Dtos;

public sealed record BadgeResponse(
    string Id,
    string Category,
    string Tier,
    string Icon,
    int Coins,
    string Status,
    DateOnly? EarnedOn,
    long Progress,
    long Target,
    string Unit);

public sealed record BadgeList(IReadOnlyList<BadgeResponse> Badges);

public sealed record AdminBadgeResponse(string Id, string Category, string Tier, string Icon, int Coins, long Target, string Unit, bool IsEnabled, int EarnedCount);

public sealed record SetBadgeEnabledRequest(bool IsEnabled);
