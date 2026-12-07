namespace CgbSteps.Api.Features.Announcements.Entities;

/// <summary>One employee's read and hide state for an announcement. Created on first open or hide.</summary>
public sealed class AnnouncementReceipt
{
    private AnnouncementReceipt()
    {
    }

    public Guid AnnouncementId { get; private set; }

    public Guid EmployeeId { get; private set; }

    public DateTimeOffset? ReadAt { get; private set; }

    public DateTimeOffset? DismissedAt { get; private set; }

    public static AnnouncementReceipt Create(Guid announcementId, Guid employeeId) =>
        new() { AnnouncementId = announcementId, EmployeeId = employeeId };

    public void MarkRead(DateTimeOffset now) => ReadAt ??= now;

    public void Dismiss(DateTimeOffset now) => DismissedAt ??= now;
}
