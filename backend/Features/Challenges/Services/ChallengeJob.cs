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
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<ChallengeRefresher>().RefreshAsync(stoppingToken);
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
}
