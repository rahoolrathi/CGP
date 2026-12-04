using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CgbSteps.Api.Features.Auth.Controllers;

[ApiController]
[Route("api/v1/auth/admin/step-up")]
[Authorize(Policy = AuthPolicies.Admin)]
[EnableRateLimiting(AuthPolicies.AuthRateLimit)]
public sealed class AdminStepUpController(AdminMfaService mfa) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> StepUp(StepUpRequest request, CancellationToken cancellationToken)
    {
        await mfa.StepUpAsync(User.GetEmployeeId(), User.GetDeviceId(), request.Code, cancellationToken);
        return NoContent();
    }
}
