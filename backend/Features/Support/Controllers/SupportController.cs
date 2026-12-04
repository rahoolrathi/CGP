using CgbSteps.Api.Common.Audit;
using CgbSteps.Api.Common.Idempotency;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Support.Dtos;
using CgbSteps.Api.Features.Support.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Support.Controllers;

[ApiController]
public sealed class SupportController(SupportService support) : ControllerBase
{
    [HttpPost("api/v1/support/reports")]
    [Idempotent]
    public Task<ReportReceipt> Report(ProblemReport report, CancellationToken cancellationToken) =>
        support.ReportAsync(User.GetEmployeeId(), report, cancellationToken);

    [HttpGet("api/v1/admin/support/reports")]
    [Authorize(Policy = AuthPolicies.Admin)]
    public Task<SupportPage> List([FromQuery] bool open = false, [FromQuery] string? cursor = null, CancellationToken cancellationToken = default) =>
        support.ListAsync(open, cursor, cancellationToken);

    [HttpPost("api/v1/admin/support/reports/{id:guid}/resolve")]
    [Authorize(Policy = AuthPolicies.Admin)]
    [Audited("support.resolve")]
    public async Task<IActionResult> Resolve(Guid id, CancellationToken cancellationToken)
    {
        await support.ResolveAsync(id, cancellationToken);
        return NoContent();
    }
}
