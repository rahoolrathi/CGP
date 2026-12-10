using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Common.Audit;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Departments.Dtos;
using CgbSteps.Api.Features.Departments.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Departments.Controllers;

[ApiController]
[Route("api/v1/departments")]
public sealed class DepartmentsController(IDepartmentService departmentService) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<DepartmentResponse>> List(CancellationToken cancellationToken) =>
        departmentService.ListAsync(User.IsInRole(nameof(AccountRole.Admin)), cancellationToken);

    /// <summary>Marks a department as a test department, hidden from everyone but admins.</summary>
    [HttpPut("{id:guid}/hidden")]
    [Audited("department.hidden")]
    [Authorize(Policy = AuthPolicies.Admin)]
    public async Task<IActionResult> SetHidden(Guid id, SetDepartmentHiddenRequest request, CancellationToken cancellationToken)
    {
        await departmentService.SetHiddenAsync(id, request.Hidden, cancellationToken);
        return NoContent();
    }

    [HttpPost]
    [Audited("department.create")]
    [Authorize(Policy = AuthPolicies.Admin)]
    [ProducesResponseType<DepartmentResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        CreateDepartmentRequest request,
        CancellationToken cancellationToken)
    {
        var department = await departmentService.CreateAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, department);
    }

    [HttpDelete("{id:guid}")]
    [StepUp]
    [Audited("department.delete")]
    [Authorize(Policy = AuthPolicies.Admin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await departmentService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
