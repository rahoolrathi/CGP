using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Kudos.Dtos;

public sealed record AdminKudosItem(
    string Id,
    Colleague Author,
    IReadOnlyList<Colleague> Recipients,
    string Value,
    string Message,
    int Coins,
    DateTimeOffset CreatedAt,
    DateTimeOffset? HiddenAt,
    string? HiddenReason,
    int OpenReports);

public sealed record AdminKudosReport(
    string Id,
    string PostId,
    string? CommentId,
    string? CommentText,
    string PostMessage,
    Colleague Reporter,
    string Reason,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ResolvedAt);

public sealed record HideRequest([Required, StringLength(200, MinimumLength = 3)] string Reason);
