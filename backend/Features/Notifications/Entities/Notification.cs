namespace CgbSteps.Api.Features.Notifications.Entities;

public sealed class Notification
{
    private Notification()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public Guid EmployeeId { get; private set; }

    public NotificationType Type { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset? ReadAt { get; private set; }

    /// <summary>Values for the i18n strings, as a JSON object.</summary>
    public string ParamsJson { get; private set; } = "{}";

    public string? ActorInitials { get; private set; }

    public Guid? ActorId { get; private set; }

    public int? Coins { get; private set; }

    public string? TargetId { get; private set; }

    public static Notification Create(Guid employeeId, NotificationType type, string paramsJson, NotificationExtras extras, DateTimeOffset now) => new()
    {
        EmployeeId = employeeId,
        Type = type,
        ParamsJson = paramsJson,
        ActorInitials = extras.ActorInitials,
        ActorId = extras.ActorId,
        Coins = extras.Coins,
        TargetId = extras.TargetId,
        CreatedAt = now,
    };

    public void MarkRead(DateTimeOffset now) => ReadAt ??= now;
}

public sealed record NotificationExtras(int? Coins = null, string? TargetId = null, Guid? ActorId = null, string? ActorInitials = null);
