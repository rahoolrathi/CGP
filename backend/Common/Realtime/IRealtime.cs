namespace CgbSteps.Api.Common.Realtime;

public interface IRealtime
{
    Task SendToUserAsync(Guid employeeId, string eventName, object payload, CancellationToken cancellationToken);

    Task SendToDepartmentAsync(Guid departmentId, string eventName, object payload, CancellationToken cancellationToken);

    Task SendToAllAsync(string eventName, object payload, CancellationToken cancellationToken);
}
