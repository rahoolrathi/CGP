using Microsoft.Extensions.Caching.Distributed;

namespace CgbSteps.Api.Common.Caching;

/// <summary>
/// Wraps the Redis cache so an unreachable or slow Redis never breaks a request: a failure is
/// logged and the call goes to an in-memory cache on this instance instead, and Redis is left
/// alone for 30 seconds before it is tried again. So sign-in throttling keeps counting (per
/// instance) rather than failing open, and cached reads fall back to the database.
/// </summary>
public sealed partial class ResilientDistributedCache(
    IDistributedCache inner,
    IDistributedCache fallback,
    ILogger<ResilientDistributedCache> logger,
    TimeProvider clock)
    : IDistributedCache
{
    private static readonly TimeSpan PauseAfterFailure = TimeSpan.FromSeconds(30);
    private long pausedUntilTicks;
    private int reachedOnce;

    public byte[]? Get(string key) => Run(c => c.Get(key));

    public Task<byte[]?> GetAsync(string key, CancellationToken token = default) => RunAsync(c => c.GetAsync(key, token));

    public void Set(string key, byte[] value, DistributedCacheEntryOptions options) => Run(c => { c.Set(key, value, options); return true; });

    public Task SetAsync(string key, byte[] value, DistributedCacheEntryOptions options, CancellationToken token = default) =>
        RunAsync(async c => { await c.SetAsync(key, value, options, token); return true; });

    public void Refresh(string key) => Run(c => { c.Refresh(key); return true; });

    public Task RefreshAsync(string key, CancellationToken token = default) =>
        RunAsync(async c => { await c.RefreshAsync(key, token); return true; });

    public void Remove(string key) => Run(c => { c.Remove(key); return true; });

    public Task RemoveAsync(string key, CancellationToken token = default) =>
        RunAsync(async c => { await c.RemoveAsync(key, token); return true; });

    private bool Paused => clock.GetUtcNow().UtcTicks < Interlocked.Read(ref pausedUntilTicks);

    private T Run<T>(Func<IDistributedCache, T> action)
    {
        if (Paused)
        {
            return action(fallback);
        }

        try
        {
            return action(inner);
        }
#pragma warning disable CA1031 // Any Redis failure moves the call to memory; it is logged.
        catch (Exception exception)
#pragma warning restore CA1031
        {
            Trip(exception);
            return action(fallback);
        }
    }

    private async Task<T> RunAsync<T>(Func<IDistributedCache, Task<T>> action)
    {
        if (Paused)
        {
            return await action(fallback);
        }

        try
        {
            var result = await action(inner);
            if (Interlocked.Exchange(ref reachedOnce, 1) == 0)
            {
                LogReachable(logger);
            }

            return result;
        }
        catch (OperationCanceledException)
        {
            throw;
        }
#pragma warning disable CA1031 // Any Redis failure moves the call to memory; it is logged.
        catch (Exception exception)
#pragma warning restore CA1031
        {
            Trip(exception);
            return await action(fallback);
        }
    }

    private void Trip(Exception exception)
    {
        Interlocked.Exchange(ref pausedUntilTicks, (clock.GetUtcNow() + PauseAfterFailure).UtcTicks);
        LogUnavailable(logger, exception);
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Redis is reachable; sign-in limits and caches are shared by every instance")]
    private static partial void LogReachable(ILogger logger);

    [LoggerMessage(Level = LogLevel.Error, Message = "Redis is unavailable; using memory on this instance for 30 seconds. Check REDIS_URL")]
    private static partial void LogUnavailable(ILogger logger, Exception exception);
}
