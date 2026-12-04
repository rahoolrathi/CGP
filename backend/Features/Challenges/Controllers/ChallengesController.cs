using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Idempotency;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Challenges.Dtos;
using CgbSteps.Api.Features.Challenges.Services;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Challenges.Controllers;

[ApiController]
[Route("api/v1/challenges")]
public sealed class ChallengesController(ChallengeService challenges) : ControllerBase
{
    [HttpGet]
    public Task<ChallengeList> List(CancellationToken cancellationToken) =>
        challenges.ListAsync(User.GetEmployeeId(), Request.PrefersArabic(), cancellationToken);

    [HttpGet("{id:guid}")]
    public Task<ChallengeDetail> Get(Guid id, CancellationToken cancellationToken) =>
        challenges.DetailAsync(User.GetEmployeeId(), id, Request.PrefersArabic(), cancellationToken);

    [HttpPost("{id:guid}/participation")]
    [Idempotent]
    public Task<ParticipationResult> Join(Guid id, CancellationToken cancellationToken) =>
        challenges.JoinAsync(User.GetEmployeeId(), id, Request.PrefersArabic(), cancellationToken);

    [HttpDelete("{id:guid}/participation")]
    [Idempotent]
    public Task<ParticipationResult> Leave(Guid id, CancellationToken cancellationToken) =>
        challenges.LeaveAsync(User.GetEmployeeId(), id, Request.PrefersArabic(), cancellationToken);

    [HttpPut("{id:guid}/reminder")]
    public Task<ChallengeSummary> Reminder(Guid id, ReminderRequest request, CancellationToken cancellationToken) =>
        challenges.SetReminderAsync(User.GetEmployeeId(), id, request.On, Request.PrefersArabic(), cancellationToken);

    [HttpGet("{id:guid}/participants")]
    public Task<ParticipantPage> Participants(
        Guid id, [FromQuery] string? q, [FromQuery] string? cursor, [FromQuery] int limit = 30, CancellationToken cancellationToken = default) =>
        challenges.ParticipantsAsync(User.GetEmployeeId(), id, q, cursor, limit, cancellationToken);
}
