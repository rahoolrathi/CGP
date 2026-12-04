using CgbSteps.Api.Common.Jobs;

namespace CgbSteps.Api.Features.Badges.Services;

/// <summary>Refreshes badges shortly after activity changes, and for everyone once an hour.</summary>
public sealed partial class BadgeJob(IServiceScopeFactory scopes, ActivitySignal signal, ILogger<BadgeJob> logger) : BackgroundService
{
    private static readonly TimeSpan FullRunEvery = TimeSpan.FromHours(1);
    private static readonly TimeSpan RetryAfter = TimeSpan.FromSeconds(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var changes = signal.Subscribe();
        var nextFullRun = DateTimeOffset.UtcNow.AddMinutes(1);

        // Changes seen on this instance; kept when another instance holds the lock, so none are lost.
        var pending = new HashSet<Guid>();
        while (!stoppingToken.IsCancellationRequested)
        {
            var wait = nextFullRun - DateTimeOffset.UtcNow;
            if (pending.Count > 0 && wait > RetryAfter)
            {
                wait = RetryAfter;
            }

            pending.UnionWith(await changes.ReadBatchAsync(wait > TimeSpan.Zero ? wait : TimeSpan.Zero, stoppingToken));
            var fullRun = DateTimeOffset.UtcNow >= nextFullRun;
            if (!fullRun && pending.Count == 0)
            {
                continue;
            }

            try
            {
                var awarded = 0;
                var ran = await JobLock.TryRunAsync(
                    scopes,
                    JobLock.Badges,
                    async (services, ct) => awarded = await services.GetRequiredService<BadgeAwarder>().RecomputeAsync(fullRun ? null : pending, ct),
                    stoppingToken);
                if (!ran)
                {
                    // Try again shortly; never spin while another instance works.
                    LogSkipped(logger);
                    if (fullRun)
                    {
                        nextFullRun = DateTimeOffset.UtcNow + RetryAfter;
                    }

                    continue;
                }

                pending.Clear();
                if (fullRun)
                {
                    nextFullRun = DateTimeOffset.UtcNow + FullRunEvery;
                }

                if (awarded > 0)
                {
                    LogAwarded(logger, awarded);
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
                pending.Clear();
                if (fullRun)
                {
                    nextFullRun = DateTimeOffset.UtcNow + FullRunEvery;
                }
            }
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Awarded {Count} badge(s)")]
    private static partial void LogAwarded(ILogger logger, int count);

    [LoggerMessage(Level = LogLevel.Error, Message = "Badge refresh failed")]
    private static partial void LogFailed(ILogger logger, Exception exception);

    [LoggerMessage(Level = LogLevel.Debug, Message = "Skipped: another instance is running this job")]
    private static partial void LogSkipped(ILogger logger);
}
