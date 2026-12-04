using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using CgbSteps.Api.Features.Notifications.Entities;

namespace CgbSteps.Api.Features.Notifications.Dtos;

public sealed record NotificationResponse(
    string Id,
    NotificationType Type,
    DateTimeOffset CreatedAt,
    bool Read,
    JsonElement Params,
    string? ActorInitials,
    int? Coins,
    string? TargetId,
    string? ActorId);

public sealed record NotificationList(IReadOnlyList<NotificationResponse> Items);

public sealed record MarkReadRequest([MaxLength(200)] IReadOnlyList<Guid>? Ids);

public sealed record NotificationPrefsDto(bool Kudos, bool Badges, bool Challenges, bool Goal, bool Water, bool News, bool QuietHours);

public sealed record NotificationPrefsPatch(bool? Kudos, bool? Badges, bool? Challenges, bool? Goal, bool? Water, bool? News, bool? QuietHours);
