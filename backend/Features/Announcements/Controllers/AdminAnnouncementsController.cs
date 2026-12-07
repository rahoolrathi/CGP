using CgbSteps.Api.Common.Audit;
using CgbSteps.Api.Features.Announcements.Dtos;
using CgbSteps.Api.Features.Announcements.Services;
using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Announcements.Controllers;

[ApiController]
[Route("api/v1/admin/announcements")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class AdminAnnouncementsController(AdminAnnouncementService announcements) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<AdminAnnouncementResponse>> List(CancellationToken cancellationToken) => announcements.ListAsync(cancellationToken);

    [HttpGet("{id:guid}")]
    public Task<AdminAnnouncementResponse> Get(Guid id, CancellationToken cancellationToken) => announcements.GetAsync(id, cancellationToken);

    [HttpPost]
    [Audited("announcement.create")]
    public async Task<ActionResult<AdminAnnouncementResponse>> Create(AnnouncementRequest request, CancellationToken cancellationToken)
    {
        var created = await announcements.CreateAsync(User.GetEmployeeId(), request, cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPost("{id:guid}/end")]
    [Audited("announcement.end")]
    public Task<AdminAnnouncementResponse> End(Guid id, CancellationToken cancellationToken) => announcements.EndAsync(id, cancellationToken);

    [HttpDelete("{id:guid}")]
    [StepUp]
    [Audited("announcement.delete")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await announcements.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
