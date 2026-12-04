using CgbSteps.Api.Common.Idempotency;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Water.Dtos;
using CgbSteps.Api.Features.Water.Services;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Water.Controllers;

[ApiController]
[Route("api/v1/water")]
public sealed class WaterController(WaterService water) : ControllerBase
{
    [HttpGet]
    public Task<WaterOverview> Overview(CancellationToken cancellationToken) => water.OverviewAsync(User.GetEmployeeId(), cancellationToken);

    [HttpPost("entries")]
    [Idempotent]
    public Task<WaterEntryDto> Add(AddWaterRequest request, CancellationToken cancellationToken) =>
        water.AddAsync(User.GetEmployeeId(), request.Ml, cancellationToken);

    [HttpDelete("entries/{id:guid}")]
    public async Task<IActionResult> Remove(Guid id, CancellationToken cancellationToken)
    {
        await water.RemoveAsync(User.GetEmployeeId(), id, cancellationToken);
        return NoContent();
    }

    [HttpPatch("settings")]
    public Task<WaterSettingsDto> Settings(WaterSettingsPatch patch, CancellationToken cancellationToken) =>
        water.SaveSettingsAsync(User.GetEmployeeId(), patch, cancellationToken);
}
