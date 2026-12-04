using CgbSteps.Api.Common.Jobs;

namespace CgbSteps.Api.Features.Challenges.Services;

/// <summary>Refreshes challenges every 5 minutes, and soon after activity changes (at most once a minute).</summary>
public sealed partial class ChallengeJob(IServiceScopeFactory scopes, ActivitySignal signal, ILogger<ChallengeJob> logger) : BackgroundService
{
    private static readonly TimeSpan Every = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan MinGap = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var changes = signal.Subscribe();
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var ran = await JobLock.TryRunAsync(
                    scopes, JobLock.Challenges, (services, ct) => services.GetRequiredService<ChallengeRefresher>().RefreshAsync(ct), stoppingToken);
                if (!ran)
                {
                    LogSkipped(logger);
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
            }

            await Task.Delay(MinGap, stoppingToken);
            await changes.ReadBatchAsync(Every - MinGap, stoppingToken);
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Challenge refresh failed")]
    private static partial void LogFailed(ILogger logger, Exception exception);

    [LoggerMessage(Level = LogLevel.Debug, Message = "Skipped: another instance is running this job")]
    private static partial void LogSkipped(ILogger logger);
}
