using CgbSteps.Api.Features.Activity.Dtos;
using CgbSteps.Api.Features.Activity.Interfaces;
using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Activity.Controllers;

/// <summary>The signed-in employee's own activity; the id comes from the token.</summary>
[ApiController]
[Route("api/v1/me/activity")]
public sealed class MeActivityController(IActivityService activityService) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<ActivityDayResponse>> List(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken cancellationToken) =>
        activityService.ListAsync(User.GetEmployeeId(), from, to, cancellationToken);

    [HttpPut]
    public Task<IReadOnlyList<ActivityDayResponse>> Sync(SyncActivityRequest request, CancellationToken cancellationToken) =>
        activityService.SyncAsync(User.GetEmployeeId(), request, cancellationToken);
}
