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

    /// <summary>Signs the device out. Only your own devices.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Remove(Guid id, CancellationToken cancellationToken)
    {
        await authService.RemoveDeviceAsync(User.GetEmployeeId(), id, cancellationToken);
        return NoContent();
    }
}
