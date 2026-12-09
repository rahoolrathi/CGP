using Microsoft.Extensions.Caching.Distributed;

namespace CgbSteps.Api.Common.Caching;

/// <summary>
/// Wraps the Redis cache so an unreachable or slow Redis never breaks a request: a failure is
/// logged, the call behaves like a cache miss (reads return null, writes are skipped), and
/// Redis is left alone for 30 seconds before it is tried again. Callers then fall back to the
/// database, and in-memory copies (HybridCache L1) keep working.
/// </summary>
public sealed partial class ResilientDistributedCache(IDistributedCache inner, ILogger<ResilientDistributedCache> logger, TimeProvider clock)
    : IDistributedCache
{
    private static readonly TimeSpan PauseAfterFailure = TimeSpan.FromSeconds(30);
    private long pausedUntilTicks;

    public byte[]? Get(string key) => Run(() => inner.Get(key));

    public Task<byte[]?> GetAsync(string key, CancellationToken token = default) => RunAsync(() => inner.GetAsync(key, token), null);

    public void Set(string key, byte[] value, DistributedCacheEntryOptions options) => Run(() => { inner.Set(key, value, options); return true; });

    public Task SetAsync(string key, byte[] value, DistributedCacheEntryOptions options, CancellationToken token = default) =>
        RunAsync(async () => { await inner.SetAsync(key, value, options, token); return true; }, false);

    public void Refresh(string key) => Run(() => { inner.Refresh(key); return true; });

    public Task RefreshAsync(string key, CancellationToken token = default) =>
        RunAsync(async () => { await inner.RefreshAsync(key, token); return true; }, false);

    public void Remove(string key) => Run(() => { inner.Remove(key); return true; });

    public Task RemoveAsync(string key, CancellationToken token = default) =>
        RunAsync(async () => { await inner.RemoveAsync(key, token); return true; }, false);

    private bool Paused => clock.GetUtcNow().UtcTicks < Interlocked.Read(ref pausedUntilTicks);

    private T? Run<T>(Func<T> action)
    {
        if (Paused)
        {
            return default;
        }

        try
        {
            return action();
        }
#pragma warning disable CA1031 // Any Redis failure degrades to a cache miss; it is logged.
        catch (Exception exception)
#pragma warning restore CA1031
        {
            Trip(exception);
            return default;
        }
    }

    private async Task<T> RunAsync<T>(Func<Task<T>> action, T fallback)
    {
        if (Paused)
        {
            return fallback;
        }

        try
        {
            return await action();
        }
        catch (OperationCanceledException)
        {
            throw;
        }
#pragma warning disable CA1031 // Any Redis failure degrades to a cache miss; it is logged.
        catch (Exception exception)
#pragma warning restore CA1031
        {
            Trip(exception);
            return fallback;
        }
    }

    private void Trip(Exception exception)
    {
        Interlocked.Exchange(ref pausedUntilTicks, (clock.GetUtcNow() + PauseAfterFailure).UtcTicks);
        LogUnavailable(logger, exception);
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Redis is unavailable; using the database for 30 seconds. Check REDIS_URL")]
    private static partial void LogUnavailable(ILogger logger, Exception exception);
}
