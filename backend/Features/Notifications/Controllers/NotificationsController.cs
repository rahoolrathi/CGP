using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Notifications.Dtos;
using CgbSteps.Api.Features.Notifications.Services;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Notifications.Controllers;

[ApiController]
[Route("api/v1/notifications")]
public sealed class NotificationsController(NotificationService notifications) : ControllerBase
{
    [HttpGet]
    public Task<NotificationList> List(CancellationToken cancellationToken) =>
        notifications.ListAsync(User.GetEmployeeId(), cancellationToken);

    [HttpPost("read")]
    public async Task<IActionResult> MarkRead(MarkReadRequest request, CancellationToken cancellationToken)
    {
        await notifications.MarkReadAsync(User.GetEmployeeId(), request.Ids, cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await notifications.DeleteAsync(User.GetEmployeeId(), id, cancellationToken);
        return NoContent();
    }

    [HttpGet("preferences")]
    public Task<NotificationPrefsDto> Prefs(CancellationToken cancellationToken) =>
        notifications.PrefsAsync(User.GetEmployeeId(), cancellationToken);

    [HttpPatch("preferences")]
    public Task<NotificationPrefsDto> SavePrefs(NotificationPrefsPatch patch, CancellationToken cancellationToken) =>
        notifications.SavePrefsAsync(User.GetEmployeeId(), patch, cancellationToken);
}
