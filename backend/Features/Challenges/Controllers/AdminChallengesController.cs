using CgbSteps.Api.Common.Audit;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Challenges.Dtos;
using CgbSteps.Api.Features.Challenges.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Challenges.Controllers;

[ApiController]
[Route("api/v1/admin/challenges")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class AdminChallengesController(AdminChallengeService challenges) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<AdminChallengeResponse>> List(CancellationToken cancellationToken) => challenges.ListAsync(cancellationToken);

    [HttpGet("{id:guid}")]
    public Task<AdminChallengeResponse> Get(Guid id, CancellationToken cancellationToken) => challenges.GetAsync(id, cancellationToken);

    [HttpPost]
    [Audited("challenge.create")]
    public async Task<ActionResult<AdminChallengeResponse>> Create(ChallengeRequest request, CancellationToken cancellationToken)
    {
        var created = await challenges.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [Audited("challenge.update")]
    public Task<AdminChallengeResponse> Update(Guid id, ChallengeRequest request, CancellationToken cancellationToken) =>
        challenges.UpdateAsync(id, request, cancellationToken);

    [HttpPost("{id:guid}/end")]
    [Audited("challenge.end")]
    public Task<AdminChallengeResponse> End(Guid id, CancellationToken cancellationToken) => challenges.EndAsync(id, cancellationToken);

    [HttpDelete("{id:guid}")]
    [StepUp]
    [Audited("challenge.delete")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await challenges.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
