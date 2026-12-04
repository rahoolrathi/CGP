using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Interfaces;
using CgbSteps.Api.Features.Auth.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CgbSteps.Api.Features.Auth.Controllers;

/// <summary>Admin web sign-in. Tokens travel only in httpOnly cookies.</summary>
[ApiController]
[Route("api/v1/auth/admin")]
[AllowAnonymous]
[EnableRateLimiting(AuthPolicies.AuthRateLimit)]
public sealed class AdminAuthController(IAuthService authService, AdminMfaService mfa, TimeProvider clock) : ControllerBase
{
    /// <summary>Checks the password only; the session starts after the TOTP step.</summary>
    [HttpPost("sign-in")]
    public Task<AdminSignInStep> SignIn(SignInRequest request, CancellationToken cancellationToken) =>
        mfa.SignInAsync(request, cancellationToken);

    [HttpPost("mfa/enrol")]
    public Task<MfaEnrolment> Enrol(MfaTicketRequest request, CancellationToken cancellationToken) =>
        mfa.EnrolAsync(request.MfaTicket, cancellationToken);

    /// <summary>A TOTP code (or, once enrolled, a recovery code) opens the admin session.</summary>
    [HttpPost("mfa/verify")]
    public async Task<AdminMfaSession> Verify(MfaVerifyRequest request, CancellationToken cancellationToken)
    {
        var (session, recoveryCodes) = await mfa.VerifyAsync(request, cancellationToken);
        AuthCookies.Set(Response, session, clock.GetUtcNow());
        return new AdminMfaSession(session.Employee, recoveryCodes);
    }

    [HttpPost("refresh")]
    public async Task<AdminSessionResponse> Refresh(CancellationToken cancellationToken)
    {
        if (Request.Cookies[AuthCookies.Refresh] is not { Length: > 0 } refreshToken)
        {
            throw new AppException(StatusCodes.Status401Unauthorized, AppConstants.ErrorCodes.Unauthorized);
        }

        try
        {
            var session = await authService.RefreshAsync(refreshToken, adminOnly: true, cancellationToken);
            AuthCookies.Set(Response, session, clock.GetUtcNow());
            return new AdminSessionResponse(session.Employee);
        }
        catch (AppException)
        {
            AuthCookies.Clear(Response);
            throw;
        }
    }

    [HttpPost("sign-out")]
    public async Task<IActionResult> SignOutAdmin(CancellationToken cancellationToken)
    {
        if (Request.Cookies[AuthCookies.Refresh] is { Length: > 0 } refreshToken)
        {
            await authService.SignOutAsync(refreshToken, cancellationToken);
        }

        AuthCookies.Clear(Response);
        return NoContent();
    }
}
