namespace CgbSteps.Api.Features.Notifications.Entities;

public sealed class NotificationPreferences
{
    private NotificationPreferences()
    {
    }

    public Guid EmployeeId { get; private set; }

    public bool Kudos { get; set; } = true;

    public bool Badges { get; set; } = true;

    public bool Challenges { get; set; } = true;

    public bool Goal { get; set; } = true;

    public bool Water { get; set; } = true;

    public bool News { get; set; } = true;

    public bool QuietHours { get; set; }

    public static NotificationPreferences Create(Guid employeeId) => new() { EmployeeId = employeeId };

    public bool Allows(NotificationType type) => type switch
    {
        NotificationType.Kudos or NotificationType.KudosReaction => Kudos,
        NotificationType.Badge => Badges,
        NotificationType.ChallengeRank or NotificationType.ChallengeNew or NotificationType.RankUp => Challenges,
        NotificationType.Water => Water,
        NotificationType.Streak => Goal,
        NotificationType.Announcement => News,
        _ => true,
    };
}
