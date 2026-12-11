using CgbSteps.Api.Common.Dtos;
using CgbSteps.Api.Features.Employees.Dtos;
using CgbSteps.Api.Features.Employees.Entities;

namespace CgbSteps.Api.Features.Employees.Interfaces;

public interface IEmployeeRepository
{
    Task<PagedResponse<EmployeeResponse>> ListAsync(EmployeeListQuery query, CancellationToken cancellationToken);

    Task<EmployeeResponse?> GetResponseByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<Employee?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<bool> EmployeeIdExistsAsync(string employeeId, CancellationToken cancellationToken);

    Task<bool> WorkEmailExistsAsync(string workEmail, CancellationToken cancellationToken);

    Task<bool> WorkEmailTakenAsync(string workEmail, Guid exceptId, CancellationToken cancellationToken);

    /// <summary>Returns which of the given employee IDs and emails are already taken.</summary>
    Task<(HashSet<string> EmployeeIds, HashSet<string> WorkEmails)> FindExistingAsync(
        IReadOnlyCollection<string> employeeIds,
        IReadOnlyCollection<string> workEmails,
        CancellationToken cancellationToken);

    void Add(Employee employee);

    void Remove(Employee employee);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
