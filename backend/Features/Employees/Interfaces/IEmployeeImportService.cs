using CgbSteps.Api.Features.Employees.Dtos;

namespace CgbSteps.Api.Features.Employees.Interfaces;

public interface IEmployeeImportService
{
    /// <summary>
    /// Imports a CSV roster with the header employeeId,fullName,workEmail,department.
    /// New employees are added, existing ones are skipped, and missing departments are created.
    /// </summary>
    Task<ImportEmployeesResponse> ImportAsync(IFormFile? file, CancellationToken cancellationToken);
}
