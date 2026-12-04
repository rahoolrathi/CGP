using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Rankings.Dtos;
using CgbSteps.Api.Features.Rankings.Services;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Rankings.Controllers;

[ApiController]
[Route("api/v1/rankings")]
public sealed class RankingsController(RankingService rankings) : ControllerBase
{
    private const string PeriodPattern = "^(today|week|month)$";

    [HttpGet("people")]
    public Task<PeopleRanking> People(
        [FromQuery, RegularExpression(PeriodPattern)] string period = RankingPeriods.Week,
        [FromQuery, RegularExpression("^(all|department)$")] string scope = "all",
        [FromQuery, StringLength(10)] string? cursor = null,
        CancellationToken cancellationToken = default) =>
        rankings.PeopleAsync(User.GetEmployeeId(), period, scope, cursor, cancellationToken);

    [HttpGet("departments")]
    public Task<DepartmentRankingResponse> Departments(
        [FromQuery, RegularExpression(PeriodPattern)] string period = RankingPeriods.Week,
        CancellationToken cancellationToken = default) =>
        rankings.DepartmentsAsync(User.GetEmployeeId(), period, cancellationToken);

    [HttpGet("departments/{id:guid}")]
    public Task<DepartmentDetail> Department(
        Guid id,
        [FromQuery, RegularExpression(PeriodPattern)] string period = RankingPeriods.Week,
        CancellationToken cancellationToken = default) =>
        rankings.DepartmentAsync(User.GetEmployeeId(), id, period, cancellationToken);
}
