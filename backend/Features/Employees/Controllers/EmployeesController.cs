using CgbSteps.Api.Common.Audit;
using CgbSteps.Api.Common.Dtos;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Employees.Dtos;
using CgbSteps.Api.Features.Employees.Interfaces;
using CgbSteps.Api.Features.Employees.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Employees.Controllers;

[ApiController]
[Route("api/v1/employees")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class EmployeesController(
    IEmployeeService employeeService,
    IEmployeeImportService importService) : ControllerBase
{
    [HttpGet]
    public Task<PagedResponse<EmployeeResponse>> List(
        [FromQuery] EmployeeListQuery query,
        CancellationToken cancellationToken) =>
        employeeService.ListAsync(query, cancellationToken);

    [HttpPost]
    [Audited("employee.create")]
    [ProducesResponseType<EmployeeResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        CreateEmployeeRequest request,
        CancellationToken cancellationToken)
    {
        var employee = await employeeService.CreateAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, employee);
    }

    [HttpPatch("{id:guid}/department")]
    [Audited("employee.changeDepartment")]
    public Task<EmployeeResponse> ChangeDepartment(
        Guid id,
        ChangeDepartmentRequest request,
        CancellationToken cancellationToken) =>
        employeeService.ChangeDepartmentAsync(id, request, cancellationToken);

    /// <summary>Change or clear the work email. Sign-up and reset codes go only to this address.</summary>
    [HttpPatch("{id:guid}/work-email")]
    [StepUp]
    [Audited("employee.changeWorkEmail")]
    public Task<EmployeeResponse> ChangeWorkEmail(
        Guid id,
        ChangeWorkEmailRequest request,
        CancellationToken cancellationToken) =>
        employeeService.ChangeWorkEmailAsync(id, request, cancellationToken);

    [HttpDelete("{id:guid}")]
    [StepUp]
    [Audited("employee.delete")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await employeeService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    /// <summary>Make someone an admin, or remove it. Not for yourself.</summary>
    [HttpPut("{id:guid}/admin")]
    [StepUp]
    [Audited("employee.setAdmin")]
    public Task<EmployeeResponse> SetAdmin(Guid id, SetAdminRequest request, CancellationToken cancellationToken) =>
        employeeService.SetAdminAsync(id, request.Admin, User.GetEmployeeId(), cancellationToken);

    /// <summary>Upload a CSV with the header employeeId,fullName,workEmail,department.</summary>
    [HttpPost("import")]
    [Audited("employee.import")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(EmployeeImportService.MaxFileBytes + (64 * 1024))]
    public Task<ImportEmployeesResponse> Import(IFormFile? file, CancellationToken cancellationToken) =>
        importService.ImportAsync(file, cancellationToken);
}
