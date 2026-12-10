using CgbSteps.Api.Features.Departments.Dtos;

namespace CgbSteps.Api.Features.Departments.Interfaces;

public interface IDepartmentService
{
    Task<IReadOnlyList<DepartmentResponse>> ListAsync(bool includeHidden, CancellationToken cancellationToken);

    Task SetHiddenAsync(Guid id, bool hidden, CancellationToken cancellationToken);

    Task<DepartmentResponse> CreateAsync(CreateDepartmentRequest request, CancellationToken cancellationToken);

    Task DeleteAsync(Guid id, CancellationToken cancellationToken);
}
