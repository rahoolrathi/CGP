using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Announcements.Entities;
using CgbSteps.Api.Features.Notifications.Entities;
using CgbSteps.Api.Features.Notifications.Push;
using CgbSteps.Api.Features.Notifications.Services;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Announcements.Services;

/// <summary>
/// Sends an announcement to its audience: an in-app notification each (respecting the "Announcements" setting),
/// a realtime "announcements.changed" event so Home refreshes, and a push when asked for.
/// </summary>
public sealed partial class AnnouncementDelivery(
    AppDbContext db,
    NotificationService notifications,
    IRealtime realtime,
    IPushSender push,
    TimeProvider clock,
    ILogger<AnnouncementDelivery> logger)
{
    public const string ChangedEvent = "announcements.changed";

    /// <summary>Delivers every scheduled announcement whose time has come. Run by <see cref="AnnouncementJob"/>.</summary>
    public async Task DeliverDueAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var due = await db.Set<Announcement>()
            .Where(a => a.PublishedAt == null && a.EndedAt == null && a.PublishAt <= now)
            .OrderBy(a => a.PublishAt)
            .Take(20)
            .ToListAsync(cancellationToken);
        foreach (var announcement in due)
        {
            await DeliverAsync(announcement, cancellationToken);
        }
    }

    /// <summary>Marks it published and saves it (with any pending changes), then notifies.</summary>
    public async Task DeliverAsync(Announcement announcement, CancellationToken cancellationToken)
    {
        var departments = announcement.DepartmentIds;
        var recipients = await db.Accounts
            .Where(a => departments.Count == 0 || departments.Contains(a.Employee.DepartmentId))
            .Select(a => a.EmployeeId)
            .ToListAsync(cancellationToken);

        announcement.MarkPublished(recipients.Count, clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);

        var parameters = new { announcement.TitleEn, announcement.TitleAr, announcement.BodyEn, announcement.BodyAr };
        await notifications.NotifyAsync(recipients, NotificationType.Announcement, parameters, new NotificationExtras(TargetId: announcement.Id.ToString()), cancellationToken);
        await BroadcastChangedAsync(announcement, cancellationToken);

        if (announcement.SendPush)
        {
            await push.SendAsync(
                recipients,
                new PushMessage(NotificationType.Announcement, announcement.TitleEn, announcement.TitleAr, announcement.BodyEn, announcement.BodyAr, announcement.Id.ToString()),
                cancellationToken);
        }

        LogDelivered(logger, announcement.Id, recipients.Count);
    }

    public async Task BroadcastChangedAsync(Announcement announcement, CancellationToken cancellationToken)
    {
        var payload = new { id = announcement.Id.ToString() };
        if (announcement.DepartmentIds.Count == 0)
        {
            await realtime.SendToAllAsync(ChangedEvent, payload, cancellationToken);
            return;
        }

        foreach (var departmentId in announcement.DepartmentIds)
        {
            await realtime.SendToDepartmentAsync(departmentId, ChangedEvent, payload, cancellationToken);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Announcement {AnnouncementId} delivered to {Recipients} employees")]
    private static partial void LogDelivered(ILogger logger, Guid announcementId, int recipients);
}
