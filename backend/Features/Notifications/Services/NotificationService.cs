using System.Text.Json;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Notifications.Dtos;
using CgbSteps.Api.Features.Notifications.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Notifications.Services;

/// <summary>Creates in-app notifications for other features and pushes "notification.created".</summary>
public sealed class NotificationService(AppDbContext db, IRealtime realtime, TimeProvider clock)
{
    public const string CreatedEvent = "notification.created";
    private const int KeepDays = 30;

    public async Task NotifyAsync(
        IReadOnlyCollection<Guid> employeeIds,
        NotificationType type,
        object parameters,
        NotificationExtras? extras,
        CancellationToken cancellationToken)
    {
        var muted = await db.Set<NotificationPreferences>().AsNoTracking()
            .Where(p => employeeIds.Contains(p.EmployeeId))
            .ToListAsync(cancellationToken);
        var recipients = employeeIds.Except(muted.Where(p => !p.Allows(type)).Select(p => p.EmployeeId)).ToList();
        if (recipients.Count == 0)
        {
            return;
        }

        var json = JsonSerializer.Serialize(parameters, JsonSerializerOptions.Web);
        var now = clock.GetUtcNow();
        var created = recipients.Select(id => Notification.Create(id, type, json, extras ?? new NotificationExtras(), now)).ToList();
        db.AddRange(created);
        await db.SaveChangesAsync(cancellationToken);

        foreach (var notification in created)
        {
            await realtime.SendToUserAsync(notification.EmployeeId, CreatedEvent, ToResponse(notification), cancellationToken);
        }
    }

    public Task NotifyAsync(Guid employeeId, NotificationType type, object parameters, NotificationExtras? extras, CancellationToken cancellationToken) =>
        NotifyAsync([employeeId], type, parameters, extras, cancellationToken);

    public async Task<NotificationList> ListAsync(Guid employeeId, CancellationToken cancellationToken)
    {
        var since = clock.GetUtcNow().AddDays(-KeepDays);
        var rows = await db.Set<Notification>().AsNoTracking()
            .Where(n => n.EmployeeId == employeeId && n.CreatedAt >= since)
            .OrderByDescending(n => n.CreatedAt)
            .Take(200)
            .ToListAsync(cancellationToken);
        return new NotificationList([.. rows.Select(ToResponse)]);
    }

    public async Task MarkReadAsync(Guid employeeId, IReadOnlyList<Guid>? ids, CancellationToken cancellationToken)
    {
        var unread = db.Set<Notification>().Where(n => n.EmployeeId == employeeId && n.ReadAt == null);
        if (ids is not null)
        {
            unread = unread.Where(n => ids.Contains(n.Id));
        }

        var now = clock.GetUtcNow();
        await unread.ExecuteUpdateAsync(s => s.SetProperty(n => n.ReadAt, now), cancellationToken);
    }

    public async Task DeleteAsync(Guid employeeId, Guid id, CancellationToken cancellationToken)
    {
        var deleted = await db.Set<Notification>().Where(n => n.EmployeeId == employeeId && n.Id == id).ExecuteDeleteAsync(cancellationToken);
        if (deleted == 0)
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.NotFound);
        }
    }

    public async Task<NotificationPrefsDto> PrefsAsync(Guid employeeId, CancellationToken cancellationToken) =>
        ToDto(await db.Set<NotificationPreferences>().AsNoTracking().FirstOrDefaultAsync(p => p.EmployeeId == employeeId, cancellationToken)
            ?? NotificationPreferences.Create(employeeId));

    public async Task<NotificationPrefsDto> SavePrefsAsync(Guid employeeId, NotificationPrefsPatch patch, CancellationToken cancellationToken)
    {
        var prefs = await db.Set<NotificationPreferences>().FirstOrDefaultAsync(p => p.EmployeeId == employeeId, cancellationToken);
        if (prefs is null)
        {
            prefs = NotificationPreferences.Create(employeeId);
            db.Add(prefs);
        }

        prefs.Kudos = patch.Kudos ?? prefs.Kudos;
        prefs.Badges = patch.Badges ?? prefs.Badges;
        prefs.Challenges = patch.Challenges ?? prefs.Challenges;
        prefs.Goal = patch.Goal ?? prefs.Goal;
        prefs.Water = patch.Water ?? prefs.Water;
        prefs.News = patch.News ?? prefs.News;
        prefs.QuietHours = patch.QuietHours ?? prefs.QuietHours;
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(prefs);
    }

    /// <summary>Removes notifications older than 30 days. Called by the maintenance job.</summary>
    public Task<int> PurgeAsync(CancellationToken cancellationToken)
    {
        var before = clock.GetUtcNow().AddDays(-KeepDays);
        return db.Set<Notification>().Where(n => n.CreatedAt < before).ExecuteDeleteAsync(cancellationToken);
    }

    private static NotificationResponse ToResponse(Notification n)
    {
        using var parameters = JsonDocument.Parse(n.ParamsJson);
        return new NotificationResponse(
            n.Id.ToString(), n.Type, n.CreatedAt, n.ReadAt is not null, parameters.RootElement.Clone(),
            n.ActorInitials, n.Coins, n.TargetId, n.ActorId?.ToString());
    }

    private static NotificationPrefsDto ToDto(NotificationPreferences p) =>
        new(p.Kudos, p.Badges, p.Challenges, p.Goal, p.Water, p.News, p.QuietHours);
}
