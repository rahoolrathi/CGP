using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Dtos;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Departments.Entities;
using CgbSteps.Api.Features.Employees.Dtos;
using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Employees.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Employees.Repositories;

public sealed class EmployeeRepository(AppDbContext db, TimeProvider clock) : IEmployeeRepository
{
    public async Task<PagedResponse<EmployeeResponse>> ListAsync(
        EmployeeListQuery query,
        CancellationToken cancellationToken)
    {
        var employees = db.Employees.AsNoTracking();

        if (query.DepartmentId is { } departmentId)
        {
            employees = employees.Where(e => e.DepartmentId == departmentId);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = $"%{LikeHelper.Escape(query.Search.Trim())}%";
            employees = employees.Where(e =>
                EF.Functions.ILike(e.FullName, pattern, LikeHelper.EscapeCharacter)
                || EF.Functions.ILike(e.EmployeeId, pattern, LikeHelper.EscapeCharacter)
                || (e.WorkEmail != null && EF.Functions.ILike(e.WorkEmail, pattern, LikeHelper.EscapeCharacter)));
        }

        var now = clock.GetUtcNow();
        var total = await employees.CountAsync(cancellationToken);
        var items = await employees
            .OrderBy(e => e.FullName)
            .ThenBy(e => e.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(e => new EmployeeResponse(
                e.Id, e.EmployeeId, e.FullName, e.WorkEmail, e.DepartmentId, e.Department.Name, e.CreatedAt,
                db.Accounts.Any(a => a.EmployeeId == e.Id),
                db.Devices.Count(d => d.Account.EmployeeId == e.Id && !d.IsAdminSession && d.RevokedAt == null
                    && db.RefreshTokens.Any(t => t.DeviceId == d.Id && t.UsedAt == null && t.ExpiresAt > now)),
                e.AdminOnSignUp || db.Accounts.Any(a => a.EmployeeId == e.Id && a.Role == AccountRole.Admin)))
            .ToListAsync(cancellationToken);

        return new PagedResponse<EmployeeResponse>(items, query.Page, query.PageSize, total);
    }

    public Task<EmployeeResponse?> GetResponseByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        return db.Employees
            .AsNoTracking()
            .Where(e => e.Id == id)
            .Select(e => new EmployeeResponse(
                e.Id, e.EmployeeId, e.FullName, e.WorkEmail, e.DepartmentId, e.Department.Name, e.CreatedAt,
                db.Accounts.Any(a => a.EmployeeId == e.Id),
                db.Devices.Count(d => d.Account.EmployeeId == e.Id && !d.IsAdminSession && d.RevokedAt == null
                    && db.RefreshTokens.Any(t => t.DeviceId == d.Id && t.UsedAt == null && t.ExpiresAt > now)),
                e.AdminOnSignUp || db.Accounts.Any(a => a.EmployeeId == e.Id && a.Role == AccountRole.Admin)))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public Task<Employee?> GetByIdAsync(Guid id, CancellationToken cancellationToken) =>
        db.Employees.FirstOrDefaultAsync(e => e.Id == id, cancellationToken);

    public Task<bool> EmployeeIdExistsAsync(string employeeId, CancellationToken cancellationToken) =>
        db.Employees.AnyAsync(e => e.EmployeeId == employeeId, cancellationToken);

    public Task<bool> WorkEmailExistsAsync(string workEmail, CancellationToken cancellationToken) =>
        db.Employees.AnyAsync(e => e.WorkEmail == workEmail, cancellationToken);

    public Task<bool> WorkEmailTakenAsync(string workEmail, Guid exceptId, CancellationToken cancellationToken) =>
        db.Employees.AnyAsync(e => e.WorkEmail == workEmail && e.Id != exceptId, cancellationToken);

    public async Task<(HashSet<string> EmployeeIds, HashSet<string> WorkEmails)> FindExistingAsync(
        IReadOnlyCollection<string> employeeIds,
        IReadOnlyCollection<string> workEmails,
        CancellationToken cancellationToken)
    {
        var takenIds = await db.Employees
            .Where(e => employeeIds.Contains(e.EmployeeId))
            .Select(e => e.EmployeeId)
            .ToListAsync(cancellationToken);

        var takenEmails = await db.Employees
            .Where(e => e.WorkEmail != null && workEmails.Contains(e.WorkEmail))
            .Select(e => e.WorkEmail!)
            .ToListAsync(cancellationToken);

        return ([.. takenIds], [.. takenEmails]);
    }

    public void Add(Employee employee) => db.Employees.Add(employee);

    public void Remove(Employee employee) => db.Employees.Remove(employee);

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);
}
