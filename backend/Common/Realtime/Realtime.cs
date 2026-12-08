using Microsoft.AspNetCore.SignalR;

namespace CgbSteps.Api.Common.Realtime;

public sealed class Realtime(IHubContext<RealtimeHub> hub) : IRealtime
{
    public Task SendToUserAsync(Guid employeeId, string eventName, object payload, CancellationToken cancellationToken) =>
        hub.Clients.Group(RealtimeHub.UserGroup(employeeId)).SendAsync(eventName, payload, cancellationToken);

    public Task SendToDeviceAsync(Guid deviceId, string eventName, object payload, CancellationToken cancellationToken) =>
        hub.Clients.Group(RealtimeHub.DeviceGroup(deviceId)).SendAsync(eventName, payload, cancellationToken);

    public Task SendToDepartmentAsync(Guid departmentId, string eventName, object payload, CancellationToken cancellationToken) =>
        hub.Clients.Group(RealtimeHub.DepartmentGroup(departmentId)).SendAsync(eventName, payload, cancellationToken);

    public Task SendToAllAsync(string eventName, object payload, CancellationToken cancellationToken) =>
        hub.Clients.All.SendAsync(eventName, payload, cancellationToken);
}
