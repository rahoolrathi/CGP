using CgbSteps.Api.Common.Idempotency;
using CgbSteps.Api.Features.Activity.Dtos;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.History.Dtos;
using CgbSteps.Api.Features.History.Services;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.History.Controllers;

[ApiController]
[Route("api/v1/me")]
public sealed class HistoryController(HistoryService history) : ControllerBase
{
    [HttpGet("history/summary")]
    public Task<HistorySummary> Summary(CancellationToken cancellationToken) =>
        history.SummaryAsync(User.GetEmployeeId(), cancellationToken);

    /// <summary>At most 62 days per call.</summary>
    [HttpGet("history/days")]
    public Task<IReadOnlyList<ActivityDayResponse>> Days([FromQuery] DateOnly from, [FromQuery] DateOnly to, CancellationToken cancellationToken) =>
        history.DaysAsync(User.GetEmployeeId(), from, to, cancellationToken);

    [HttpPost("streak/rewards/{days:int}/collect")]
    [Idempotent]
    public Task<CollectResult> Collect(int days, CancellationToken cancellationToken) =>
        history.CollectAsync(User.GetEmployeeId(), days, cancellationToken);
}
