using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Auth.Controllers;

[ApiController]
[Route("api/v1/me/devices")]
public sealed class DevicesController(IAuthService authService) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<DeviceResponse>> List(CancellationToken cancellationToken) =>
        authService.ListDevicesAsync(User.GetEmployeeId(), User.GetDeviceId(), cancellationToken);

    /// <summary>Registers this phone for push notifications (or updates its token or language).</summary>
    [HttpPut("current/push")]
    public async Task<IActionResult> SetPush(PushTokenRequest request, CancellationToken cancellationToken)
    {
        await authService.SetPushTokenAsync(User.GetDeviceId(), request.Token, request.Language, cancellationToken);
        return NoContent();
    }

    /// <summary>Stops push notifications to this phone.</summary>
    [HttpDelete("current/push")]
    public async Task<IActionResult> ClearPush(CancellationToken cancellationToken)
    {
        await authService.SetPushTokenAsync(User.GetDeviceId(), null, null, cancellationToken);
        return NoContent();
    }

    /// <summary>Signs the device out. Only your own devices.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Remove(Guid id, CancellationToken cancellationToken)
    {
        await authService.RemoveDeviceAsync(User.GetEmployeeId(), id, cancellationToken);
        return NoContent();
    }
}
