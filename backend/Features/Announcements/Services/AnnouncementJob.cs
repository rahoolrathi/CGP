using CgbSteps.Api.Common.Jobs;

namespace CgbSteps.Api.Features.Announcements.Services;

/// <summary>Delivers scheduled announcements, checking once a minute on one instance at a time.</summary>
public sealed partial class AnnouncementJob(IServiceScopeFactory scopes, TimeProvider clock, ILogger<AnnouncementJob> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1), clock);
        do
        {
            try
            {
                await JobLock.TryRunAsync(
                    scopes, JobLock.Announcements, (services, ct) => services.GetRequiredService<AnnouncementDelivery>().DeliverDueAsync(ct), stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Announcement delivery failed")]
    private static partial void LogFailed(ILogger logger, Exception exception);
}
