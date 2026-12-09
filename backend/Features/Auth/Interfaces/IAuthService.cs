using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Entities;

namespace CgbSteps.Api.Features.Auth.Interfaces;

public interface IAuthService
{
    Task<SignInResponse> SignInAsync(SignInRequest request, string deviceName, bool adminOnly, CancellationToken cancellationToken);

    /// <summary>Checks the password (with lockout) and returns the account, without starting a session.</summary>
    Task<Account> CheckPasswordAsync(SignInRequest request, bool adminOnly, CancellationToken cancellationToken);

    Task<SignInResponse> StartSessionAsync(Account account, string deviceName, bool adminOnly, DateTimeOffset now, CancellationToken cancellationToken);

    Task SendCodeAsync(SendCodeRequest request, bool arabic, CancellationToken cancellationToken);

    Task<TicketResponse> VerifyCodeAsync(VerifyCodeRequest request, CancellationToken cancellationToken);

    Task<SignInResponse> CreateAccountAsync(TicketPasswordRequest request, string deviceName, CancellationToken cancellationToken);

    Task ResetPasswordAsync(TicketPasswordRequest request, CancellationToken cancellationToken);

    /// <summary>Ends every session of this person except the calling device. Returns how many ended.</summary>
    Task<int> SignOutOtherDevicesAsync(Guid employeeId, Guid deviceId, CancellationToken cancellationToken);

    Task ChangePasswordAsync(Guid employeeId, Guid deviceId, ChangePasswordRequest request, CancellationToken cancellationToken);

    Task<SignInResponse> RefreshAsync(string refreshToken, bool adminOnly, CancellationToken cancellationToken);

    Task SignOutAsync(Guid deviceId, CancellationToken cancellationToken);

    /// <summary>Signs out the device that owns this refresh token, if any.</summary>
    Task SignOutAsync(string refreshToken, CancellationToken cancellationToken);

    Task<IReadOnlyList<DeviceResponse>> ListDevicesAsync(Guid employeeId, Guid currentDeviceId, CancellationToken cancellationToken);

    Task RemoveDeviceAsync(Guid employeeId, Guid deviceId, CancellationToken cancellationToken);

    Task SetPushTokenAsync(Guid deviceId, string? token, string? language, CancellationToken cancellationToken);
}
