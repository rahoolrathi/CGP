using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CgbSteps.Api.Features.Auth.Controllers;

[ApiController]
[Route("api/v1/auth")]
[EnableRateLimiting(AuthPolicies.AuthRateLimit)]
public sealed class AuthController(IAuthService authService) : ControllerBase
{
    [HttpPost("sign-in")]
    [AllowAnonymous]
    public Task<SignInResponse> SignIn(SignInRequest request, CancellationToken cancellationToken) =>
        authService.SignInAsync(request, DeviceName.From(Request), adminOnly: false, cancellationToken);

    /// <summary>Always 202, whether or not a code was sent, so it can't be used to find accounts.</summary>
    [HttpPost("codes")]
    [AllowAnonymous]
    public async Task<IActionResult> SendCode(SendCodeRequest request, CancellationToken cancellationToken)
    {
        await authService.SendCodeAsync(request, Request.PrefersArabic(), cancellationToken);
        return Accepted();
    }

    [HttpPost("codes/verify")]
    [AllowAnonymous]
    public Task<TicketResponse> VerifyCode(VerifyCodeRequest request, CancellationToken cancellationToken) =>
        authService.VerifyCodeAsync(request, cancellationToken);

    [HttpPost("accounts")]
    [AllowAnonymous]
    public Task<SignInResponse> CreateAccount(TicketPasswordRequest request, CancellationToken cancellationToken) =>
        authService.CreateAccountAsync(request, DeviceName.From(Request), cancellationToken);

    [HttpPost("password-reset")]
    [AllowAnonymous]
    public async Task<IActionResult> ResetPassword(TicketPasswordRequest request, CancellationToken cancellationToken)
    {
        await authService.ResetPasswordAsync(request, cancellationToken);
        return NoContent();
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public Task<SignInResponse> Refresh(RefreshRequest request, CancellationToken cancellationToken) =>
        authService.RefreshAsync(request.RefreshToken, adminOnly: false, cancellationToken);

    [HttpPost("password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request, CancellationToken cancellationToken)
    {
        await authService.ChangePasswordAsync(User.GetEmployeeId(), User.GetDeviceId(), request, cancellationToken);
        return NoContent();
    }

    /// <summary>"Sign out of other devices": ends every session but this one, including any
    /// started after the app last loaded its device list.</summary>
    [HttpPost("sign-out-others")]
    public async Task<SignOutOthersResponse> SignOutOthers(CancellationToken cancellationToken) =>
        new(await authService.SignOutOtherDevicesAsync(User.GetEmployeeId(), User.GetDeviceId(), cancellationToken));

    [HttpPost("sign-out")]
    public async Task<IActionResult> SignOutDevice(CancellationToken cancellationToken)
    {
        await authService.SignOutAsync(User.GetDeviceId(), cancellationToken);
        return NoContent();
    }
}

public sealed record SignOutOthersResponse(int Ended);
