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

    Task DeleteAsync(Guid id, CancellationToken cancellationToken);
}
