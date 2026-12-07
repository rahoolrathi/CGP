using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Notifications.Entities;
using FirebaseAdmin.Messaging;
using FcmNotification = FirebaseAdmin.Messaging.Notification;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Notifications.Push;

/// <summary>
/// Sends pushes through Firebase Cloud Messaging to every signed-in phone of the recipients that registered a token.
/// Skips people who turned that kind of notification off, and forgets tokens FCM reports as gone.
/// Logs counts only: no titles, tokens or employee ids.
/// </summary>
public sealed partial class FcmPushSender(
    FirebaseMessaging messaging,
    IServiceScopeFactory scopes,
    ILogger<FcmPushSender> logger) : IPushSender
{
    private const int BatchSize = 500; // FCM's limit for one batch call.
    private const int MaxBodyLength = 180;
    private const string Maroon = "#8A1538";

    public async Task SendAsync(IReadOnlyCollection<Guid> employeeIds, PushMessage message, CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var muted = (await db.Set<NotificationPreferences>().AsNoTracking()
                .Where(p => employeeIds.Contains(p.EmployeeId))
                .ToListAsync(cancellationToken))
            .Where(p => !p.Allows(message.Type))
            .Select(p => p.EmployeeId)
            .ToHashSet();
        var recipients = employeeIds.Where(id => !muted.Contains(id)).ToList();

        var phones = await db.Devices.AsNoTracking()
            .Where(d => recipients.Contains(d.Account.EmployeeId)
                && d.RevokedAt == null
                && !d.IsAdminSession
                && d.PushToken != null)
            .Select(d => new { Token = d.PushToken!, d.PushLanguage })
            .ToListAsync(cancellationToken);

        var sent = 0;
        var gone = new List<string>();
        foreach (var language in phones.GroupBy(p => p.PushLanguage == "ar" ? "ar" : "en"))
        {
            var title = language.Key == "ar" ? message.TitleAr : message.TitleEn;
            var body = Shorten(language.Key == "ar" ? message.BodyAr : message.BodyEn);
            foreach (var batch in language.Select(p => p.Token).Distinct().Chunk(BatchSize))
            {
                var response = await messaging.SendEachAsync(batch.Select(token => Build(token, title, body, message)), cancellationToken);
                sent += response.SuccessCount;
                gone.AddRange(response.Responses
                    .Select((r, i) => (r, Token: batch[i]))
                    .Where(x => !x.r.IsSuccess && x.r.Exception?.MessagingErrorCode is MessagingErrorCode.Unregistered or MessagingErrorCode.InvalidArgument)
                    .Select(x => x.Token));
            }
        }

        if (gone.Count > 0)
        {
            await db.Devices.Where(d => d.PushToken != null && gone.Contains(d.PushToken))
                .ExecuteUpdateAsync(s => s.SetProperty(d => d.PushToken, (string?)null), cancellationToken);
        }

        LogSent(logger, message.Type, sent, phones.Count, gone.Count);
    }

    // The app sends the FCM registration token (what Android's Firebase SDK and expo-notifications give us).
    // The SDK now marks Token as deprecated in favour of installation ids (Fid), which the app does not have.
#pragma warning disable CS0618
    private static Message Build(string token, string title, string body, PushMessage message) => new()
    {
        Token = token,
        Notification = new FcmNotification { Title = title, Body = body },
        Data = new Dictionary<string, string>
        {
            ["type"] = JsonNamingPolicyCamel(message.Type),
            ["targetId"] = message.TargetId ?? string.Empty,
        },
        Android = new AndroidConfig
        {
            Priority = Priority.High,
            Notification = new AndroidNotification { ChannelId = ChannelFor(message.Type), Color = Maroon },
        },
    };
#pragma warning restore CS0618

    /// <summary>The app creates these channels; people can mute each one in Android settings.</summary>
    private static string ChannelFor(NotificationType type) =>
        type == NotificationType.Announcement ? "announcements" : "default";

    private static string JsonNamingPolicyCamel(NotificationType type)
    {
        var name = type.ToString();
        return char.ToLowerInvariant(name[0]) + name[1..];
    }

    private static string Shorten(string text) =>
        text.Length <= MaxBodyLength ? text : string.Concat(text.AsSpan(0, MaxBodyLength - 1).TrimEnd(), "…");

    [LoggerMessage(Level = LogLevel.Information, Message = "{Type} push sent to {Sent} of {Phones} phones; {Gone} stale tokens removed")]
    private static partial void LogSent(ILogger logger, NotificationType type, int sent, int phones, int gone);
}
