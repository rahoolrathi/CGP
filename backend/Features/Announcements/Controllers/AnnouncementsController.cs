using CgbSteps.Api.Features.Announcements.Dtos;
using CgbSteps.Api.Features.Announcements.Services;
using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Announcements.Controllers;

[ApiController]
[Route("api/v1/announcements")]
public sealed class AnnouncementsController(AnnouncementService announcements) : ControllerBase
{
    [HttpGet]
    public Task<AnnouncementList> List(CancellationToken cancellationToken) =>
        announcements.ListAsync(User.GetEmployeeId(), cancellationToken);

    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> Read(Guid id, CancellationToken cancellationToken)
    {
        await announcements.MarkReadAsync(User.GetEmployeeId(), id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/dismiss")]
    public async Task<IActionResult> Dismiss(Guid id, CancellationToken cancellationToken)
    {
        await announcements.DismissAsync(User.GetEmployeeId(), id, cancellationToken);
        return NoContent();
    }
}
