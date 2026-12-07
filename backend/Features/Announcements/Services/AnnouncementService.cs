using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Announcements.Dtos;
using CgbSteps.Api.Features.Announcements.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Announcements.Services;

/// <summary>What an employee sees: live announcements for everyone or for their department.</summary>
public sealed class AnnouncementService(AppDbContext db, TimeProvider clock)
{
    private const int MaxItems = 20;

    public async Task<AnnouncementList> ListAsync(Guid employeeId, CancellationToken cancellationToken)
    {
        var departmentId = await DepartmentOfAsync(employeeId, cancellationToken);
        var today = QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
        var rows = await Visible(departmentId, today)
            .OrderByDescending(a => a.PublishedAt)
            .Take(MaxItems)
            .Select(a => new
            {
                Announcement = a,
                Receipt = db.Set<AnnouncementReceipt>().FirstOrDefault(r => r.AnnouncementId == a.Id && r.EmployeeId == employeeId),
            })
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        return new AnnouncementList([.. rows.Select(r => new AnnouncementResponse(
            r.Announcement.Id.ToString(),
            r.Announcement.TitleEn,
            r.Announcement.TitleAr,
            r.Announcement.BodyEn,
            r.Announcement.BodyAr,
            r.Announcement.Pinned,
            r.Announcement.DepartmentIds.Count == 0,
            r.Announcement.PublishedAt!.Value,
            r.Announcement.VisibleUntil,
            r.Receipt != null && r.Receipt.ReadAt != null,
            r.Receipt != null && r.Receipt.DismissedAt != null))]);
    }

    public Task MarkReadAsync(Guid employeeId, Guid id, CancellationToken cancellationToken) =>
        UpdateReceiptAsync(employeeId, id, (r, now) => r.MarkRead(now), cancellationToken);

    /// <summary>Hides the Home card. It also counts as read: the employee has seen it.</summary>
    public Task DismissAsync(Guid employeeId, Guid id, CancellationToken cancellationToken) =>
        UpdateReceiptAsync(employeeId, id, (r, now) => { r.MarkRead(now); r.Dismiss(now); }, cancellationToken);

    private async Task UpdateReceiptAsync(Guid employeeId, Guid id, Action<AnnouncementReceipt, DateTimeOffset> change, CancellationToken cancellationToken)
    {
        var departmentId = await DepartmentOfAsync(employeeId, cancellationToken);
        var now = clock.GetUtcNow();
        // Only announcements this employee can see, so ids of other departments' announcements reveal nothing.
        if (!await Visible(departmentId, QatarTimeHelper.ToQatarDate(now)).AnyAsync(a => a.Id == id, cancellationToken))
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.NotFound);
        }

        var receipt = await db.Set<AnnouncementReceipt>().FirstOrDefaultAsync(r => r.AnnouncementId == id && r.EmployeeId == employeeId, cancellationToken);
        if (receipt is null)
        {
            receipt = AnnouncementReceipt.Create(id, employeeId);
            db.Add(receipt);
        }

        change(receipt, now);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Two taps raced to create the receipt; the other one won, which is the same outcome.
        }
    }

    private IQueryable<Announcement> Visible(Guid departmentId, DateOnly today) =>
        db.Set<Announcement>().Where(a =>
            a.PublishedAt != null
            && a.EndedAt == null
            && a.VisibleUntil >= today
            && (a.DepartmentIds.Count == 0 || a.DepartmentIds.Contains(departmentId)));

    private async Task<Guid> DepartmentOfAsync(Guid employeeId, CancellationToken cancellationToken) =>
        await db.Employees.Where(e => e.Id == employeeId).Select(e => (Guid?)e.DepartmentId).FirstOrDefaultAsync(cancellationToken)
        ?? throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);
}
