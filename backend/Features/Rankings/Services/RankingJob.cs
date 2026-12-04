using CgbSteps.Api.Common.Jobs;

namespace CgbSteps.Api.Features.Rankings.Services;

/// <summary>Refreshes rankings every 10 minutes, and soon after activity changes (at most once a minute).</summary>
public sealed partial class RankingJob(IServiceScopeFactory scopes, ActivitySignal signal, ILogger<RankingJob> logger) : BackgroundService
{
    private static readonly TimeSpan Every = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan MinGap = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var changes = signal.Subscribe();
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<RankingRefresher>().RefreshAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
            }

            await Task.Delay(MinGap, stoppingToken);
            await changes.ReadBatchAsync(Every - MinGap, stoppingToken);
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Ranking refresh failed")]
    private static partial void LogFailed(ILogger logger, Exception exception);
}
