using CgbSteps.Api.Common.Audit;
using CgbSteps.Api.Common.Idempotency;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Badges.Dtos;
using CgbSteps.Api.Features.Badges.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Badges.Controllers;

[ApiController]
[Route("api/v1/badges")]
public sealed class BadgesController(BadgeService badges) : ControllerBase
{
    [HttpGet]
    public Task<BadgeList> List(CancellationToken cancellationToken) =>
        badges.ListAsync(User.GetEmployeeId(), cancellationToken);

    [HttpPost("{id}/seen")]
    public Task<BadgeResponse> Seen([FromRoute] string id, CancellationToken cancellationToken) =>
        badges.MarkSeenAsync(User.GetEmployeeId(), id, cancellationToken);

    [HttpPost("{id}/share")]
    [Idempotent]
    public async Task<IActionResult> Share([FromRoute] string id, CancellationToken cancellationToken)
    {
        await badges.ShareAsync(User.GetEmployeeId(), id, cancellationToken);
        return NoContent();
    }
}

[ApiController]
[Route("api/v1/admin/badges")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class AdminBadgesController(BadgeService badges) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<AdminBadgeResponse>> List(CancellationToken cancellationToken) => badges.AdminListAsync(cancellationToken);

    [HttpPut("{id}/enabled")]
    [Audited("badge.setEnabled")]
    public async Task<IActionResult> SetEnabled([FromRoute] string id, SetBadgeEnabledRequest request, CancellationToken cancellationToken)
    {
        await badges.SetEnabledAsync(id, request.IsEnabled, cancellationToken);
        return NoContent();
    }
}
