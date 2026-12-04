using CgbSteps.Api.Features.Coins.Entities;

namespace CgbSteps.Api.Features.Coins.Dtos;

public sealed record WalletSummary(int Balance, int DailyGiftCap, int GivenToday, int Earned, int Spent);

public sealed record CoinEntryResponse(
    string Id,
    CoinEntryKind Kind,
    int Amount,
    DateTimeOffset OccurredAt,
    int BalanceAfter,
    string? Subject,
    int? Place,
    int? Days);

public sealed record WalletPage(WalletSummary Summary, IReadOnlyList<CoinEntryResponse> Entries, string? NextCursor);
