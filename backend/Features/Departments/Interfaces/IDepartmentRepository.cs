using CgbSteps.Api.Features.Departments.Dtos;
using CgbSteps.Api.Features.Departments.Entities;

namespace CgbSteps.Api.Features.Departments.Interfaces;

public interface IDepartmentRepository
{
    Task<IReadOnlyList<DepartmentResponse>> ListAsync(bool includeHidden, CancellationToken cancellationToken);

    Task<IReadOnlyList<Department>> GetAllAsync(CancellationToken cancellationToken);

    Task<Department?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<bool> NameExistsAsync(string name, CancellationToken cancellationToken);

    Task<bool> HasEmployeesAsync(Guid id, CancellationToken cancellationToken);

    void Add(Department department);

    void Remove(Department department);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
