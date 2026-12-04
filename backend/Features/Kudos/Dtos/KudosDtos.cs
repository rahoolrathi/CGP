using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Kudos.Entities;

namespace CgbSteps.Api.Features.Kudos.Dtos;

public sealed record Colleague(string Id, string FullName, string DepartmentId, string DepartmentName);

public sealed record ReactionSummary(string Emoji, int Count, bool Mine);

public sealed record KudosCommentDto(string Id, Colleague Author, string Text, DateTimeOffset CreatedAt, IReadOnlyList<ReactionSummary> Reactions);

public sealed record CoinShare(string ColleagueId, int FromKudos, int FromGifts);

public sealed record CoinEvent(string Id, Colleague Giver, string Kind, int Coins, IReadOnlyList<string>? RecipientIds, DateTimeOffset CreatedAt);

public sealed record KudosPostDto(
    string Id,
    Colleague Author,
    IReadOnlyList<Colleague> Recipients,
    KudosValue Value,
    string Message,
    KudosSticker? Sticker,
    int Coins,
    string Split,
    IReadOnlyList<CoinShare> CoinShares,
    IReadOnlyList<CoinEvent> CoinEvents,
    DateTimeOffset CreatedAt,
    IReadOnlyList<ReactionSummary> Reactions,
    IReadOnlyList<KudosCommentDto> Comments);

public sealed record Page<T>(IReadOnlyList<T> Items, string? NextCursor);

public sealed record KudosWallet(int Balance, int DailyGiftCap, int GivenToday);

public sealed record DirectoryDepartment(string Id, string Name);

public sealed record Directory(IReadOnlyList<DirectoryDepartment> Departments, IReadOnlyList<Colleague> Colleagues);

public sealed record Reactor(Colleague Colleague, IReadOnlyList<string> Emojis);

public sealed record CoinAllocation(Guid ColleagueId, [Range(0, 10_000)] int Coins);

public sealed record NewKudos(
    [Required] IReadOnlyList<Guid> RecipientIds,
    KudosValue Value,
    [Required] string Message,
    KudosSticker? Sticker,
    IReadOnlyList<CoinAllocation>? Allocations);

public sealed record CommentRequest([Required] string Text);

public sealed record GiftRequest([Range(1, 10_000)] int Amount, IReadOnlyList<Guid>? RecipientIds);

public sealed record ReportRequest(Guid? CommentId, [StringLength(300)] string? Reason);
