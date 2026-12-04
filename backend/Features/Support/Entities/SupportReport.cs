namespace CgbSteps.Api.Features.Support.Entities;

public enum ReportCategory
{
    Steps,
    SignIn,
    Kudos,
    Coins,
    Other,
}

public sealed class SupportReport
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    /// <summary>Numbers the ticket the employee can quote.</summary>
    public long Seq { get; set; }

    public Guid EmployeeId { get; set; }

    public ReportCategory Category { get; set; }

    public string Message { get; set; } = string.Empty;

    public string? DeviceApp { get; set; }

    public string? DeviceBuild { get; set; }

    public string? DeviceOs { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? ResolvedAt { get; set; }

    public string Ticket => $"CGB-{Seq}";
}
