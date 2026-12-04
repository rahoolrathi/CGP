namespace CgbSteps.Api.Features.Badges.Entities;

public sealed class EmployeeBadge
{
    private EmployeeBadge()
    {
    }

    public Guid EmployeeId { get; private set; }

    public string BadgeId { get; private set; } = string.Empty;

    public long Progress { get; private set; }

    /// <summary>Qatar day it was earned.</summary>
    public DateOnly? EarnedOn { get; private set; }

    public DateTimeOffset? SeenAt { get; private set; }

    public DateTimeOffset? SharedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static EmployeeBadge Create(Guid employeeId, string badgeId) => new() { EmployeeId = employeeId, BadgeId = badgeId };

    /// <summary>Updates progress; returns true when this update earns the badge.</summary>
    public bool Update(long progress, long target, DateOnly today, DateTimeOffset now)
    {
        Progress = Math.Max(Progress, progress);
        UpdatedAt = now;
        if (EarnedOn is null && Progress >= target)
        {
            EarnedOn = today;
            return true;
        }

        return false;
    }

    public void MarkSeen(DateTimeOffset now) => SeenAt ??= now;

    public void MarkShared(DateTimeOffset now) => SharedAt ??= now;
}
