namespace CgbSteps.Api.Features.Departments.Dtos;

public sealed record DepartmentResponse(Guid Id, string Name, int EmployeeCount, DateTimeOffset CreatedAt, bool IsHidden = false);

public sealed record SetDepartmentHiddenRequest(bool Hidden);
