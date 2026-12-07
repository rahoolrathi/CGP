namespace CgbSteps.Api.Features.Employees.Dtos;

/// <param name="ActiveDevices">Phones currently signed in: not signed out, holding an unused, unexpired refresh token.</param>
public sealed record EmployeeResponse(
    Guid Id,
    string EmployeeId,
    string FullName,
    string WorkEmail,
    Guid DepartmentId,
    string DepartmentName,
    DateTimeOffset CreatedAt,
    bool HasAccount,
    int ActiveDevices);
