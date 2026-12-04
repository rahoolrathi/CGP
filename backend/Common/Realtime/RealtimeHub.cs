using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace CgbSteps.Api.Common.Realtime;

/// <summary>One hub for all live updates. Clients only listen; the server sends through IRealtime.</summary>
[Authorize]
public sealed class RealtimeHub : Hub
{
    public const string Path = "/api/v1/hub";

    public static string UserGroup(Guid employeeId) => $"user:{employeeId}";

    public static string DepartmentGroup(Guid departmentId) => $"dept:{departmentId}";

    public override async Task OnConnectedAsync()
    {
        var user = Context.User!;
        await Groups.AddToGroupAsync(Context.ConnectionId, UserGroup(user.GetEmployeeId()));

        if (Guid.TryParse(user.FindFirst(AuthClaims.Department)?.Value, out var departmentId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, DepartmentGroup(departmentId));
        }

        await base.OnConnectedAsync();
    }
}
