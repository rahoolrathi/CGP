using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Announcements.Entities;

namespace CgbSteps.Api.Features.Announcements.Dtos;

/// <summary>
/// Title and body are typed once, in English or Arabic; the server fills in the other language.
/// An empty department list sends to everyone. A null publishAt sends now.
/// </summary>
public sealed record AnnouncementRequest(
    [Required, StringLength(80, MinimumLength = 3)] string Title,
    [Required, StringLength(600, MinimumLength = 3)] string Body,
    [MaxLength(50)] IReadOnlyList<Guid>? DepartmentIds,
    bool Pinned,
    bool SendPush,
    DateTimeOffset? PublishAt,
    DateOnly VisibleUntil);

public sealed record AdminAnnouncementResponse(
    string Id,
    string TitleEn,
    string TitleAr,
    string BodyEn,
    string BodyAr,
    IReadOnlyList<string> DepartmentIds,
    bool Pinned,
    bool SendPush,
    DateTimeOffset PublishAt,
    DateOnly VisibleUntil,
    AnnouncementStatus Status,
    DateTimeOffset? PublishedAt,
    int RecipientCount,
    int ReadCount,
    DateTimeOffset CreatedAt);

public sealed record AnnouncementResponse(
    string Id,
    string TitleEn,
    string TitleAr,
    string BodyEn,
    string BodyAr,
    bool Pinned,
    bool ForEveryone,
    DateTimeOffset PublishedAt,
    DateOnly VisibleUntil,
    bool Read,
    bool Dismissed);

public sealed record AnnouncementList(IReadOnlyList<AnnouncementResponse> Items);
