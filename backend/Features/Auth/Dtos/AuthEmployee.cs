namespace CgbSteps.Api.Features.Auth.Dtos;

public sealed record AuthEmployee(Guid Id, string EmployeeId, string FullName, string DepartmentName, string? Email);
