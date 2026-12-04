using CgbSteps.Api.Common.Jobs;

namespace CgbSteps.Api.Features.Badges.Services;

/// <summary>Refreshes badges shortly after activity changes, and for everyone once an hour.</summary>
public sealed partial class BadgeJob(IServiceScopeFactory scopes, ActivitySignal signal, ILogger<BadgeJob> logger) : BackgroundService
{
    private static readonly TimeSpan FullRunEvery = TimeSpan.FromHours(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var changes = signal.Subscribe();
        var nextFullRun = DateTimeOffset.UtcNow.AddMinutes(1);
        while (!stoppingToken.IsCancellationRequested)
        {
            var wait = nextFullRun - DateTimeOffset.UtcNow;
            var changed = await changes.ReadBatchAsync(wait > TimeSpan.Zero ? wait : TimeSpan.Zero, stoppingToken);
            var fullRun = DateTimeOffset.UtcNow >= nextFullRun;
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var awarder = scope.ServiceProvider.GetRequiredService<BadgeAwarder>();
                var awarded = await awarder.RecomputeAsync(fullRun ? null : changed, stoppingToken);
                if (awarded > 0)
                {
                    LogAwarded(logger, awarded);
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
            }

            if (fullRun)
            {
                nextFullRun = DateTimeOffset.UtcNow + FullRunEvery;
            }
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Awarded {Count} badge(s)")]
    private static partial void LogAwarded(ILogger logger, int count);

    [LoggerMessage(Level = LogLevel.Error, Message = "Badge refresh failed")]
    private static partial void LogFailed(ILogger logger, Exception exception);
}
