using CgbSteps.Api.Common.Idempotency;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Calories.Dtos;
using CgbSteps.Api.Features.Calories.Services;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Calories.Controllers;

[ApiController]
[Route("api/v1/calories")]
public sealed class CaloriesController(CalorieService calories) : ControllerBase
{
    [HttpGet]
    public Task<CalorieOverview> Overview(CancellationToken cancellationToken) => calories.OverviewAsync(User.GetEmployeeId(), cancellationToken);

    /// <summary>A past day's log (Asia/Qatar day, yyyy-MM-dd).</summary>
    [HttpGet("days/{date}")]
    public Task<CalorieDayDetail> Day(DateOnly date, CancellationToken cancellationToken) =>
        calories.DayAsync(User.GetEmployeeId(), date, cancellationToken);

    /// <summary>Daily totals for a week or month view; at most 42 days.</summary>
    [HttpGet("history")]
    public Task<IReadOnlyList<CalorieDay>> History([FromQuery] DateOnly from, [FromQuery] DateOnly to, CancellationToken cancellationToken) =>
        calories.HistoryAsync(User.GetEmployeeId(), from, to, cancellationToken);

    [HttpPost("entries")]
    [Idempotent]
    public Task<CalorieEntryDto> Add(AddCaloriesRequest request, CancellationToken cancellationToken) =>
        calories.AddAsync(User.GetEmployeeId(), request.Kcal, request.Kind, request.Name, cancellationToken);

    [HttpPatch("entries/{id:guid}")]
    public Task<CalorieEntryDto> Edit(Guid id, EditCaloriesRequest request, CancellationToken cancellationToken) =>
        calories.EditAsync(User.GetEmployeeId(), id, request, cancellationToken);

    [HttpDelete("entries/{id:guid}")]
    public async Task<IActionResult> Remove(Guid id, CancellationToken cancellationToken)
    {
        await calories.RemoveAsync(User.GetEmployeeId(), id, cancellationToken);
        return NoContent();
    }

    [HttpPatch("settings")]
    public Task<CalorieSettingsDto> Settings(CalorieSettingsPatch patch, CancellationToken cancellationToken) =>
        calories.SaveSettingsAsync(User.GetEmployeeId(), patch, cancellationToken);
}
