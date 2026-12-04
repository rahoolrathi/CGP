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
                await using var scope = scopes.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var before = clock.GetUtcNow().AddDays(-1);
                await db.Set<IdempotencyRecord>().Where(r => r.CreatedAt < before).ExecuteDeleteAsync(stoppingToken);
                await db.Set<MfaChallenge>().Where(c => c.ExpiresAt < before).ExecuteDeleteAsync(stoppingToken);
                await scope.ServiceProvider.GetRequiredService<NotificationService>().PurgeAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogFailed(logger, ex);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Maintenance failed")]
    private static partial void LogFailed(ILogger logger, Exception exception);
}
