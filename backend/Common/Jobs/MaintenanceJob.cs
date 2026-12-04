using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Idempotency;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Notifications.Services;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Common.Jobs;

/// <summary>Hourly clean-up: old notifications (30 days) and idempotency records (1 day).</summary>
public sealed partial class MaintenanceJob(IServiceScopeFactory scopes, TimeProvider clock, ILogger<MaintenanceJob> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1), clock);
        do
        {
            try
            {
                await JobLock.TryRunAsync(scopes, JobLock.Maintenance, PurgeAsync, stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task PurgeAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        var db = services.GetRequiredService<AppDbContext>();
        var before = clock.GetUtcNow().AddDays(-1);
        await db.Set<IdempotencyRecord>().Where(r => r.CreatedAt < before).ExecuteDeleteAsync(cancellationToken);
        await db.Set<MfaChallenge>().Where(c => c.ExpiresAt < before).ExecuteDeleteAsync(cancellationToken);
        await services.GetRequiredService<NotificationService>().PurgeAsync(cancellationToken);
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Maintenance failed")]
    private static partial void LogFailed(ILogger logger, Exception exception);
}
