using CgbSteps.Api.Common.Translation;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Announcements.Dtos;
using CgbSteps.Api.Features.Announcements.Entities;
using CgbSteps.Api.Features.Notifications.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Announcements.Services;

public sealed class AdminAnnouncementService(AppDbContext db, AnnouncementDelivery delivery, ITextTranslator translator, TimeProvider clock)
{
    public const string InvalidAnnouncement = "invalidAnnouncement";
    private const int MaxScheduleDays = 60;
    private const int TitleMax = 80;
    private const int BodyMax = 600;
    private const int MaxVisibleDays = 92;

    public async Task<IReadOnlyList<AdminAnnouncementResponse>> ListAsync(CancellationToken cancellationToken)
    {
        var rows = await db.Set<Announcement>().AsNoTracking()
            .OrderByDescending(a => a.PublishAt)
            .Take(200)
            .ToListAsync(cancellationToken);
        var ids = rows.Select(a => a.Id).ToList();
        var reads = await db.Set<AnnouncementReceipt>()
            .Where(r => ids.Contains(r.AnnouncementId) && r.ReadAt != null)
            .GroupBy(r => r.AnnouncementId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);
        var today = Today();
        return [.. rows.Select(a => ToResponse(a, reads.GetValueOrDefault(a.Id), today))];
    }

    public async Task<AdminAnnouncementResponse> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var announcement = await FindAsync(id, cancellationToken);
        var reads = await db.Set<AnnouncementReceipt>().CountAsync(r => r.AnnouncementId == id && r.ReadAt != null, cancellationToken);
        return ToResponse(announcement, reads, Today());
    }

    public async Task<AdminAnnouncementResponse> CreateAsync(Guid adminId, AnnouncementRequest request, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var publishAt = request.PublishAt is { } at && at > now ? at : now;
        var departments = (request.DepartmentIds ?? []).Distinct().ToList();
        if (publishAt > now.AddDays(MaxScheduleDays)
            || request.VisibleUntil < QatarTimeHelper.ToQatarDate(publishAt)
            || request.VisibleUntil > QatarTimeHelper.ToQatarDate(publishAt).AddDays(MaxVisibleDays))
        {
            throw AppException.BadRequest(InvalidAnnouncement);
        }

        if (departments.Count > 0
            && await db.Departments.CountAsync(d => departments.Contains(d.Id), cancellationToken) != departments.Count)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.InvalidDepartment);
        }

        var text = await translator.ToBothAsync([request.Title.Trim(), request.Body.Trim()], cancellationToken);
        var announcement = Announcement.Create(
            Fit(text[0].En, TitleMax), Fit(text[0].Ar, TitleMax), Fit(text[1].En, BodyMax), Fit(text[1].Ar, BodyMax),
            departments, request.Pinned, request.SendPush, publishAt, request.VisibleUntil, adminId, now);
        db.Add(announcement);

        if (publishAt <= now)
        {
            await delivery.DeliverAsync(announcement, cancellationToken);
        }
        else
        {
            await db.SaveChangesAsync(cancellationToken);
        }

        return ToResponse(announcement, 0, Today());
    }

    /// <summary>Takes it off Home and out of the app's list now. A scheduled one is never sent.</summary>
    public async Task<AdminAnnouncementResponse> EndAsync(Guid id, CancellationToken cancellationToken)
    {
        var announcement = await FindAsync(id, cancellationToken);
        announcement.End(clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
        if (announcement.PublishedAt is not null)
        {
            await delivery.BroadcastChangedAsync(announcement, cancellationToken);
        }

        return await GetAsync(id, cancellationToken);
    }

    /// <summary>Removes it everywhere, including the notifications it created.</summary>
    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var announcement = await FindAsync(id, cancellationToken);
        var target = id.ToString();
        await db.Set<Notification>()
            .Where(n => n.Type == NotificationType.Announcement && n.TargetId == target)
            .ExecuteDeleteAsync(cancellationToken);
        db.Remove(announcement);
        await db.SaveChangesAsync(cancellationToken);
        if (announcement.PublishedAt is not null)
        {
            await delivery.BroadcastChangedAsync(announcement, cancellationToken);
        }
    }

    /// <summary>A translation can come back longer than the text typed; cut it to the column size.</summary>
    private static string Fit(string text, int max) => text.Length <= max ? text : text[..max].TrimEnd();

    private async Task<Announcement> FindAsync(Guid id, CancellationToken cancellationToken) =>
        await db.Set<Announcement>().FirstOrDefaultAsync(a => a.Id == id, cancellationToken)
        ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFound);

    private DateOnly Today() => QatarTimeHelper.ToQatarDate(clock.GetUtcNow());

    private static AdminAnnouncementResponse ToResponse(Announcement a, int reads, DateOnly today) => new(
        a.Id.ToString(), a.TitleEn, a.TitleAr, a.BodyEn, a.BodyAr,
        [.. a.DepartmentIds.Select(d => d.ToString())],
        a.Pinned, a.SendPush, a.PublishAt, a.VisibleUntil, a.StatusOn(today),
        a.PublishedAt, a.RecipientCount, reads, a.CreatedAt);
}
