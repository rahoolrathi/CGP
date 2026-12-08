namespace CgbSteps.Api.Common.Realtime;

public interface IRealtime
{
    Task SendToUserAsync(Guid employeeId, string eventName, object payload, CancellationToken cancellationToken);

    /// <summary>Only the phone (or browser) signed in as this device.</summary>
    Task SendToDeviceAsync(Guid deviceId, string eventName, object payload, CancellationToken cancellationToken);

    Task SendToDepartmentAsync(Guid departmentId, string eventName, object payload, CancellationToken cancellationToken);

    Task SendToAllAsync(string eventName, object payload, CancellationToken cancellationToken);
}
