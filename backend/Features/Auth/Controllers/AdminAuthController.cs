using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CgbSteps.Api.Features.Auth.Controllers;

/// <summary>Admin web sign-in. Tokens travel only in httpOnly cookies.</summary>
[ApiController]
[Route("api/v1/auth/admin")]
[AllowAnonymous]
[EnableRateLimiting(AuthPolicies.AuthRateLimit)]
public sealed class AdminAuthController(IAuthService authService, TimeProvider clock) : ControllerBase
{
    [HttpPost("sign-in")]
    public async Task<AdminSessionResponse> SignIn(SignInRequest request, CancellationToken cancellationToken)
    {
        var session = await authService.SignInAsync(request, DeviceName.AdminWeb, adminOnly: true, cancellationToken);
        AuthCookies.Set(Response, session, clock.GetUtcNow());
        return new AdminSessionResponse(session.Employee);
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
