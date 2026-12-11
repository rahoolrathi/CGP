using CgbSteps.Api.Common.Audit;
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
        var workEmail = string.IsNullOrWhiteSpace(request.WorkEmail) ? null : EmployeeRules.NormalizeEmail(request.WorkEmail);
        var departmentId = request.DepartmentId!.Value;

        if (await departments.GetByIdAsync(departmentId, cancellationToken) is null)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.DepartmentNotFound);
        }

        if (await employees.EmployeeIdExistsAsync(employeeId, cancellationToken))
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.EmployeeIdExists);
        }

        if (workEmail is not null && await employees.WorkEmailExistsAsync(workEmail, cancellationToken))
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

    public async Task<EmployeeResponse> ChangeWorkEmailAsync(
        Guid id,
        ChangeWorkEmailRequest request,
        CancellationToken cancellationToken)
    {
        var workEmail = string.IsNullOrWhiteSpace(request.WorkEmail) ? null : EmployeeRules.NormalizeEmail(request.WorkEmail);

        var employee = await employees.GetByIdAsync(id, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);

        if (workEmail == employee.WorkEmail)
        {
            return await GetResponseAsync(id, cancellationToken);
        }

        // Password reset codes go to this address, so a signed-up employee must keep one.
        if (workEmail is null && await db.Accounts.AnyAsync(a => a.EmployeeId == id, cancellationToken))
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.WorkEmailRequired);
        }

        if (workEmail is not null && await employees.WorkEmailTakenAsync(workEmail, id, cancellationToken))
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.WorkEmailExists);
        }

        employee.ChangeWorkEmail(workEmail);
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

        // The audit log must outlive real admins, so someone who acted with an account stays.
        // Entries by someone who never had an account can only be seed data: they go with them.
        var hasAccount = await db.Accounts.AnyAsync(a => a.EmployeeId == id, cancellationToken);
        var authored = db.Set<AuditEntry>().Where(a => a.ActorEmployeeId == id);
        if (await authored.AnyAsync(cancellationToken))
        {
            if (hasAccount)
            {
                throw AppException.Conflict(AppConstants.ErrorCodes.EmployeeHasAuditHistory);
            }

            await authored.ExecuteDeleteAsync(cancellationToken);
        }

        employees.Remove(employee);
        await employees.SaveChangesAsync(cancellationToken);

        foreach (var deviceId in deviceIds)
        {
            sessionGuard.Forget(deviceId);
        }

        // An open app signs out at once and says why; a closed one finds out on its next refresh.
        await realtime.SendToUserAsync(id, RealtimeHub.SessionEndedEvent, new { reason = "accountRemoved" }, cancellationToken);
    }

    public async Task<EmployeeResponse> SetAdminAsync(Guid id, bool admin, Guid actorId, CancellationToken cancellationToken)
    {
        // Removing your own admin could leave nobody able to sign in to the dashboard.
        if (id == actorId)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.OwnAdminRole);
        }

        var employee = await employees.GetByIdAsync(id, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);
        var account = await db.Accounts.FirstOrDefaultAsync(a => a.EmployeeId == id, cancellationToken);
        var endedDevices = new List<Guid>();
        if (account is null)
        {
            employee.SetAdminOnSignUp(admin);
        }
        else if (admin)
        {
            account.MakeAdmin();
        }
        else
        {
            account.RemoveAdmin();
            employee.SetAdminOnSignUp(false);
            // End their dashboard sessions now; their phone stays signed in.
            var now = clock.GetUtcNow();
            var adminDevices = await db.Devices
                .Where(d => d.AccountId == account.Id && d.IsAdminSession && d.RevokedAt == null)
                .ToListAsync(cancellationToken);
            foreach (var device in adminDevices)
            {
                device.Revoke(now);
                endedDevices.Add(device.Id);
            }
        }

        await employees.SaveChangesAsync(cancellationToken);
        foreach (var deviceId in endedDevices)
        {
            sessionGuard.Forget(deviceId);
        }

        return await GetResponseAsync(id, cancellationToken);
    }

    private async Task<EmployeeResponse> GetResponseAsync(Guid id, CancellationToken cancellationToken) =>
        await employees.GetResponseByIdAsync(id, cancellationToken)
        ?? throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);
}
