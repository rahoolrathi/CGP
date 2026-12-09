using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Interfaces;
using CgbSteps.Api.Features.Employees.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Auth.Repositories;

public sealed class AuthRepository(AppDbContext db) : IAuthRepository
{
    public Task<Employee?> FindEmployeeAsync(string employeeId, CancellationToken cancellationToken) =>
        db.Employees.Include(e => e.Department).FirstOrDefaultAsync(e => e.EmployeeId == employeeId, cancellationToken);

    public Task<Employee?> FindEmployeeAsync(Guid id, CancellationToken cancellationToken) =>
        db.Employees.FirstOrDefaultAsync(e => e.Id == id, cancellationToken);

    public Task<bool> WorkEmailTakenAsync(string workEmail, Guid exceptEmployeeId, CancellationToken cancellationToken) =>
        db.Employees.AnyAsync(e => e.WorkEmail == workEmail && e.Id != exceptEmployeeId, cancellationToken);

    public Task<Account?> FindAccountAsync(string employeeId, CancellationToken cancellationToken) =>
        Accounts().FirstOrDefaultAsync(a => a.Employee.EmployeeId == employeeId, cancellationToken);

    public Task<Account?> FindAccountAsync(Guid employeeId, CancellationToken cancellationToken) =>
        Accounts().FirstOrDefaultAsync(a => a.EmployeeId == employeeId, cancellationToken);

    public Task<bool> AccountExistsAsync(Guid employeeId, CancellationToken cancellationToken) =>
        db.Accounts.AnyAsync(a => a.EmployeeId == employeeId, cancellationToken);

    public Task<VerificationCode?> LatestCodeAsync(Guid employeeId, CodePurpose purpose, CancellationToken cancellationToken) =>
        db.VerificationCodes
            .Where(c => c.EmployeeId == employeeId && c.Purpose == purpose)
            .OrderByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<int> CountCodesSinceAsync(Guid employeeId, DateTimeOffset since, CancellationToken cancellationToken) =>
        db.VerificationCodes.CountAsync(c => c.EmployeeId == employeeId && c.CreatedAt > since, cancellationToken);

    public Task<VerificationCode?> FindByTicketAsync(string ticketHash, CancellationToken cancellationToken) =>
        db.VerificationCodes.FirstOrDefaultAsync(c => c.TicketHash == ticketHash, cancellationToken);

    public Task<RefreshToken?> FindRefreshTokenAsync(string tokenHash, CancellationToken cancellationToken) =>
        db.RefreshTokens
            .Include(t => t.Device).ThenInclude(d => d.Account).ThenInclude(a => a.Employee).ThenInclude(e => e.Department)
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash, cancellationToken);

    public async Task<bool> TryUseRefreshTokenAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken) =>
        await db.RefreshTokens
            .Where(t => t.Id == id && t.UsedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsedAt, now), cancellationToken) == 1;

    public Task<Device?> FindDeviceAsync(Guid id, CancellationToken cancellationToken) =>
        db.Devices.Include(d => d.Account).FirstOrDefaultAsync(d => d.Id == id, cancellationToken);

    public async Task<IReadOnlyList<DeviceResponse>> ListDevicesAsync(
        Guid employeeId,
        Guid currentDeviceId,
        CancellationToken cancellationToken) =>
        await db.Devices
            .AsNoTracking()
            .Where(d => d.Account.EmployeeId == employeeId && d.RevokedAt == null)
            .OrderByDescending(d => d.LastActiveAt)
            .Select(d => new DeviceResponse(d.Id, d.Name, d.CreatedAt, d.LastActiveAt, d.Id == currentDeviceId))
            .ToListAsync(cancellationToken);

    public Task<List<Guid>> ActiveDeviceIdsAsync(Guid accountId, CancellationToken cancellationToken) =>
        db.Devices.Where(d => d.AccountId == accountId && d.RevokedAt == null).Select(d => d.Id).ToListAsync(cancellationToken);

    public Task<int> RevokeDevicesAsync(Guid accountId, Guid? keepDeviceId, DateTimeOffset now, CancellationToken cancellationToken) =>
        db.Devices
            .Where(d => d.AccountId == accountId && d.RevokedAt == null && d.Id != keepDeviceId)
            .ExecuteUpdateAsync(s => s.SetProperty(d => d.RevokedAt, now), cancellationToken);

    public Task ClearPushTokenAsync(string token, Guid exceptDeviceId, CancellationToken cancellationToken) =>
        db.Devices
            .Where(d => d.PushToken == token && d.Id != exceptDeviceId)
            .ExecuteUpdateAsync(s => s.SetProperty(d => d.PushToken, (string?)null), cancellationToken);

    public void Add(object entity) => db.Add(entity);

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);

    private IQueryable<Account> Accounts() => db.Accounts.Include(a => a.Employee).ThenInclude(e => e.Department);
}
