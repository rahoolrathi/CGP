using CgbSteps.Api.Features.Notifications.Entities;

namespace CgbSteps.Api.Features.Notifications.Push;

/// <summary>What a push says, in both languages; each phone gets the one its app is set to.</summary>
public sealed record PushMessage(
    NotificationType Type,
    string TitleEn,
    string TitleAr,
    string BodyEn,
    string BodyAr,
    string? TargetId);

/// <summary>Sends phone pushes to employees who allow that kind of notification.</summary>
public interface IPushSender
{
    Task SendAsync(IReadOnlyCollection<Guid> employeeIds, PushMessage message, CancellationToken cancellationToken);
}

/// <summary>Used when Firebase is not configured: records only how many would have been sent (no text, no ids).</summary>
public sealed partial class NoPushSender(ILogger<NoPushSender> logger) : IPushSender
{
    public Task SendAsync(IReadOnlyCollection<Guid> employeeIds, PushMessage message, CancellationToken cancellationToken)
    {
        LogSkipped(logger, message.Type, employeeIds.Count);
        return Task.CompletedTask;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Push not configured; skipped {Type} push to {Count} employees")]
    private static partial void LogSkipped(ILogger logger, NotificationType type, int count);
}
