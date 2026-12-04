namespace CgbSteps.Api.Features.Coins.Entities;

public sealed record CoinPosting(
    CoinEntryKind Kind,
    int Amount,
    string? Ref = null,
    string? Subject = null,
    int? Place = null,
    int? Days = null);
