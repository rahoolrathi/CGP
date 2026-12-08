using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Dtos;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Auth.Services;
using Microsoft.EntityFrameworkCore;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Departments.Interfaces;
using CgbSteps.Api.Features.Employees.Dtos;
using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Employees.Helpers;
using CgbSteps.Api.Features.Employees.Interfaces;

namespace CgbSteps.Api.Features.Employees.Services;

public sealed class EmployeeService(
    IEmployeeRepository employees,
    IDepartmentRepository departments,
    AppDbContext db,
    IRealtime realtime,
    DeviceSessionGuard sessionGuard,
    TimeProvider clock) : IEmployeeService
{
    public Task<PagedResponse<EmployeeResponse>> ListAsync(
        EmployeeListQuery query,
        CancellationToken cancellationToken) =>
        employees.ListAsync(query, cancellationToken);

    public async Task<EmployeeResponse> CreateAsync(
        CreateEmployeeRequest request,
        CancellationToken cancellationToken)
    {
        var employeeId = EmployeeRules.NormalizeEmployeeId(request.EmployeeId);
        var workEmail = EmployeeRules.NormalizeEmail(request.WorkEmail);
        var departmentId = request.DepartmentId!.Value;

        if (await departments.GetByIdAsync(departmentId, cancellationToken) is null)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.DepartmentNotFound);
        }

        if (await employees.EmployeeIdExistsAsync(employeeId, cancellationToken))
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.EmployeeIdExists);
        }

        if (await employees.WorkEmailExistsAsync(workEmail, cancellationToken))
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.WorkEmailExists);
        }

        var employee = Employee.Create(
            employeeId, request.FullName.Trim(), workEmail, departmentId, clock.GetUtcNow());
        employees.Add(employee);
        await employees.SaveChangesAsync(cancellationToken);

        return await GetResponseAsync(employee.Id, cancellationToken);
    }

    public async Task<EmployeeResponse> ChangeDepartmentAsync(
        Guid id,
        ChangeDepartmentRequest request,
        CancellationToken cancellationToken)
    {
        var departmentId = request.DepartmentId!.Value;

        var employee = await employees.GetByIdAsync(id, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);

        if (await departments.GetByIdAsync(departmentId, cancellationToken) is null)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.DepartmentNotFound);
        }

        employee.ChangeDepartment(departmentId);
        await employees.SaveChangesAsync(cancellationToken);

        return await GetResponseAsync(id, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var employee = await employees.GetByIdAsync(id, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);

        // Their devices go with the account (cascade); remember them to end the sessions right away.
        var deviceIds = await db.Devices.AsNoTracking()
            .Where(d => d.Account.EmployeeId == id)
            .Select(d => d.Id)
            .ToListAsync(cancellationToken);

        employees.Remove(employee);
        await employees.SaveChangesAsync(cancellationToken);

        foreach (var deviceId in deviceIds)
        {
            sessionGuard.Forget(deviceId);
        }

        // An open app signs out at once and says why; a closed one finds out on its next refresh.
        await realtime.SendToUserAsync(id, RealtimeHub.SessionEndedEvent, new { reason = "accountRemoved" }, cancellationToken);
    }

    private async Task<EmployeeResponse> GetResponseAsync(Guid id, CancellationToken cancellationToken) =>
        await employees.GetResponseByIdAsync(id, cancellationToken)
        ?? throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);
}
