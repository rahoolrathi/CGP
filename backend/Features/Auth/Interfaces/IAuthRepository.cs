using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Employees.Entities;

namespace CgbSteps.Api.Features.Auth.Interfaces;

public interface IAuthRepository
{
    /// <summary>Looks up by the company employee ID (for example CGB1001), with the department.</summary>
    Task<Employee?> FindEmployeeAsync(string employeeId, CancellationToken cancellationToken);

    Task<Employee?> FindEmployeeAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>Whether another employee already has this work email.</summary>
    Task<bool> WorkEmailTakenAsync(string workEmail, Guid exceptEmployeeId, CancellationToken cancellationToken);

    Task<Account?> FindAccountAsync(string employeeId, CancellationToken cancellationToken);

    Task<Account?> FindAccountAsync(Guid employeeId, CancellationToken cancellationToken);

    Task<bool> AccountExistsAsync(Guid employeeId, CancellationToken cancellationToken);

    Task<VerificationCode?> LatestCodeAsync(Guid employeeId, CodePurpose purpose, CancellationToken cancellationToken);

    Task<int> CountCodesSinceAsync(Guid employeeId, DateTimeOffset since, CancellationToken cancellationToken);

    Task<VerificationCode?> FindByTicketAsync(string ticketHash, CancellationToken cancellationToken);

    Task<RefreshToken?> FindRefreshTokenAsync(string tokenHash, CancellationToken cancellationToken);

    /// <summary>Marks the token used. False if another request used it first.</summary>
    Task<bool> TryUseRefreshTokenAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken);

    Task<Device?> FindDeviceAsync(Guid id, CancellationToken cancellationToken);

    Task<IReadOnlyList<DeviceResponse>> ListDevicesAsync(Guid employeeId, Guid currentDeviceId, CancellationToken cancellationToken);

    Task<List<Guid>> ActiveDeviceIdsAsync(Guid accountId, CancellationToken cancellationToken);

    Task<int> RevokeDevicesAsync(Guid accountId, Guid? keepDeviceId, DateTimeOffset now, CancellationToken cancellationToken);

    void Add(object entity);

    Task SaveChangesAsync(CancellationToken cancellationToken);

    Task ClearPushTokenAsync(string token, Guid exceptDeviceId, CancellationToken cancellationToken);
}
