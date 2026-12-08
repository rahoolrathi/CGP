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

    /// <summary>A past day's log (Asia/Qatar day, yyyy-MM-dd).</summary>
    [HttpGet("days/{date}")]
    public Task<WaterDayDetail> Day(DateOnly date, CancellationToken cancellationToken) =>
        water.DayAsync(User.GetEmployeeId(), date, cancellationToken);

    /// <summary>Daily totals for a week or month view; at most 42 days.</summary>
    [HttpGet("history")]
    public Task<IReadOnlyList<WaterDay>> History([FromQuery] DateOnly from, [FromQuery] DateOnly to, CancellationToken cancellationToken) =>
        water.HistoryAsync(User.GetEmployeeId(), from, to, cancellationToken);

    [HttpPost("entries")]
    [Idempotent]
    public Task<WaterEntryDto> Add(AddWaterRequest request, CancellationToken cancellationToken) =>
        water.AddAsync(User.GetEmployeeId(), request.Ml, cancellationToken);

    [HttpPatch("entries/{id:guid}")]
    public Task<WaterEntryDto> Edit(Guid id, EditWaterRequest request, CancellationToken cancellationToken) =>
        water.EditAsync(User.GetEmployeeId(), id, request.Ml, cancellationToken);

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
