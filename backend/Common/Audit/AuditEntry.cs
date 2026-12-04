namespace CgbSteps.Api.Common.Audit;

/// <summary>An admin action. Rows are only ever added.</summary>
public sealed class AuditEntry
{
    private AuditEntry()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public long Seq { get; private set; }

    public Guid ActorEmployeeId { get; private set; }

    public string Action { get; private set; } = string.Empty;

    /// <summary>The id from the route, when the action has one.</summary>
    public string? Target { get; private set; }

    public DateTimeOffset OccurredAt { get; private set; }

    public static AuditEntry Create(Guid actorEmployeeId, string action, string? target, DateTimeOffset now) => new()
    {
        ActorEmployeeId = actorEmployeeId,
        Action = action,
        Target = target,
        OccurredAt = now,
    };
}
