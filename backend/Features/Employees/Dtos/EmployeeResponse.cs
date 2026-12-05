namespace CgbSteps.Api.Features.Employees.Dtos;

public sealed record EmployeeResponse(
    Guid Id,
    string EmployeeId,
    string FullName,
    string WorkEmail,
    Guid DepartmentId,
    string DepartmentName,
    DateTimeOffset CreatedAt,
    bool HasAccount);
