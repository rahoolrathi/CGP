namespace CgbSteps.Api.Features.Announcements.Entities;

/// <summary>
/// A message from admins to everyone or to chosen departments, written in English and Arabic.
/// It is delivered (in-app notification, realtime event, optional push) once <see cref="PublishAt"/> has passed,
/// and stays live until the end of <see cref="VisibleUntil"/> (a Qatar day) or until an admin ends it.
/// </summary>
public sealed class Announcement
{
    private Announcement()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public string TitleEn { get; private set; } = string.Empty;

    public string TitleAr { get; private set; } = string.Empty;

    public string BodyEn { get; private set; } = string.Empty;

    public string BodyAr { get; private set; } = string.Empty;

    /// <summary>Empty means everyone.</summary>
    public List<Guid> DepartmentIds { get; private set; } = [];

    /// <summary>Shown as a card on Home while live.</summary>
    public bool Pinned { get; private set; }

    public bool SendPush { get; private set; }

    public DateTimeOffset PublishAt { get; private set; }

    /// <summary>Qatar day, inclusive.</summary>
    public DateOnly VisibleUntil { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public Guid CreatedBy { get; private set; }

    /// <summary>Set by the delivery job; null while scheduled.</summary>
    public DateTimeOffset? PublishedAt { get; private set; }

    public int RecipientCount { get; private set; }

    public DateTimeOffset? EndedAt { get; private set; }

    public static Announcement Create(
        string titleEn,
        string titleAr,
        string bodyEn,
        string bodyAr,
        IReadOnlyCollection<Guid> departmentIds,
        bool pinned,
        bool sendPush,
        DateTimeOffset publishAt,
        DateOnly visibleUntil,
        Guid createdBy,
        DateTimeOffset now) => new()
        {
            TitleEn = titleEn,
            TitleAr = titleAr,
            BodyEn = bodyEn,
            BodyAr = bodyAr,
            DepartmentIds = [.. departmentIds],
            Pinned = pinned,
            SendPush = sendPush,
            PublishAt = publishAt,
            VisibleUntil = visibleUntil,
            CreatedBy = createdBy,
            CreatedAt = now,
        };

    public void MarkPublished(int recipients, DateTimeOffset now)
    {
        PublishedAt ??= now;
        RecipientCount = recipients;
    }

    public void End(DateTimeOffset now) => EndedAt ??= now;

    public AnnouncementStatus StatusOn(DateOnly today) =>
        EndedAt is not null || today > VisibleUntil ? AnnouncementStatus.Ended
        : PublishedAt is null ? AnnouncementStatus.Scheduled
        : AnnouncementStatus.Live;
}

public enum AnnouncementStatus
{
    Scheduled,
    Live,
    Ended,
}
