using CgbSteps.Api.Common.Data;

namespace CgbSteps.Api.Common.Jobs;

/// <summary>Demo only: runs <see cref="DemoDayFiller"/> every 15 minutes when DEMO_DAILY_FILL=true.</summary>
public sealed partial class DemoDayJob(IServiceScopeFactory scopes, IConfiguration configuration, ILogger<DemoDayJob> logger) : BackgroundService
{
    private static readonly TimeSpan Every = TimeSpan.FromMinutes(15);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!string.Equals(configuration["DEMO_DAILY_FILL"], "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        LogEnabled(logger);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await JobLock.TryRunAsync(
                    scopes, JobLock.DemoDay, (services, ct) => services.GetRequiredService<DemoDayFiller>().FillAsync(ct), stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
            }

            await Task.Delay(Every, stoppingToken);
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "DEMO_DAILY_FILL is on: today's steps, water and meals are generated for every employee with an account, except IDs in SKIPDEMODATA")]
    private static partial void LogEnabled(ILogger logger);

    [LoggerMessage(Level = LogLevel.Error, Message = "Demo day fill failed")]
    private static partial void LogFailed(ILogger logger, Exception exception);
}
