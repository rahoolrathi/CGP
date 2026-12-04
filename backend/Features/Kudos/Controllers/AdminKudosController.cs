using CgbSteps.Api.Common.Audit;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Kudos.Dtos;
using CgbSteps.Api.Features.Kudos.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Kudos.Controllers;

[ApiController]
[Route("api/v1/admin/kudos")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class AdminKudosController(KudosModerationService moderation) : ControllerBase
{
    [HttpGet]
    public Task<Page<AdminKudosItem>> List([FromQuery] string status = "all", [FromQuery] string? cursor = null, CancellationToken cancellationToken = default) =>
        moderation.ListAsync(status, cursor, cancellationToken);

    [HttpPost("{id:guid}/hide")]
    [StepUp]
    [Audited("kudos.hide")]
    public async Task<IActionResult> Hide(Guid id, HideRequest request, CancellationToken cancellationToken)
    {
        await moderation.HideAsync(id, request.Reason, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/restore")]
    [Audited("kudos.restore")]
    public async Task<IActionResult> Restore(Guid id, CancellationToken cancellationToken)
    {
        await moderation.RestoreAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}/comments/{commentId:guid}")]
    [Audited("kudos.hideComment")]
    public async Task<IActionResult> HideComment(Guid id, Guid commentId, CancellationToken cancellationToken)
    {
        await moderation.HideCommentAsync(id, commentId, cancellationToken);
        return NoContent();
    }

    [HttpGet("reports")]
    public Task<Page<AdminKudosReport>> Reports([FromQuery] bool open = true, [FromQuery] string? cursor = null, CancellationToken cancellationToken = default) =>
        moderation.ReportsAsync(open, cursor, cancellationToken);

    [HttpPost("reports/{reportId:guid}/resolve")]
    [Audited("kudos.resolveReport")]
    public async Task<IActionResult> Resolve(Guid reportId, CancellationToken cancellationToken)
    {
        await moderation.ResolveReportAsync(reportId, cancellationToken);
        return NoContent();
    }
}
