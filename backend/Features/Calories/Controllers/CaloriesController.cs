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

    [HttpPost("entries")]
    [Idempotent]
    public Task<CalorieEntryDto> Add(AddCaloriesRequest request, CancellationToken cancellationToken) =>
        calories.AddAsync(User.GetEmployeeId(), request.Kcal, request.Kind, cancellationToken);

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
