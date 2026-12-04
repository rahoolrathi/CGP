using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Support.Entities;

namespace CgbSteps.Api.Features.Support.Dtos;

public sealed record DeviceInfo([StringLength(20)] string App, [StringLength(20)] string Build, [StringLength(20)] string Os);

public sealed record ProblemReport(ReportCategory Category, [Required, StringLength(500)] string Message, DeviceInfo? Device);

public sealed record ReportReceipt(string Ticket);

public sealed record AdminSupportReport(
    string Id,
    string Ticket,
    string EmployeeId,
    string FullName,
    string DepartmentName,
    ReportCategory Category,
    string Message,
    DeviceInfo? Device,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ResolvedAt);

public sealed record SupportPage(IReadOnlyList<AdminSupportReport> Items, string? NextCursor);
