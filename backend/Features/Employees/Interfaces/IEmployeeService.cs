using CgbSteps.Api.Common.Dtos;
using CgbSteps.Api.Features.Employees.Dtos;

namespace CgbSteps.Api.Features.Employees.Interfaces;

public interface IEmployeeService
{
    Task<PagedResponse<EmployeeResponse>> ListAsync(EmployeeListQuery query, CancellationToken cancellationToken);

    Task<EmployeeResponse> CreateAsync(CreateEmployeeRequest request, CancellationToken cancellationToken);

    Task<EmployeeResponse> ChangeDepartmentAsync(
        Guid id,
        ChangeDepartmentRequest request,
        CancellationToken cancellationToken);

    Task<EmployeeResponse> ChangeWorkEmailAsync(
        Guid id,
        ChangeWorkEmailRequest request,
        CancellationToken cancellationToken);

    Task DeleteAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>Grants or removes admin. Someone without an account becomes admin when they sign up.</summary>
    Task<EmployeeResponse> SetAdminAsync(Guid id, bool admin, Guid actorId, CancellationToken cancellationToken);
}
