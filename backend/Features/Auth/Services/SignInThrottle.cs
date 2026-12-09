using System.Diagnostics;
using System.Globalization;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.Extensions.Caching.Distributed;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>
/// Slows password guessing without letting anyone lock a colleague out or learn whether an
/// employee ID has an account:
/// <list type="bullet">
/// <item>Failures are counted per employee ID *and* client IP. Five in 15 minutes blocks that
/// ID from that IP only, so the real person on another network can still sign in.</item>
/// <item>A higher per-ID cap (30 an hour from any IP) stops a spread-out attack.</item>
/// <item>Unknown IDs are counted exactly like real ones, so the answers never differ.</item>
/// </list>
/// Counters live in the distributed cache (Redis when configured), so every instance agrees.
/// </summary>
public sealed partial class SignInThrottle(IDistributedCache cache, IHttpContextAccessor http, TimeProvider clock, ILogger<SignInThrottle> logger)
{
    public const int PerClientLimit = 5;
    public const int PerIdLimit = 30;
    private static readonly TimeSpan ClientWindow = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan IdWindow = TimeSpan.FromHours(1);

    /// <summary>Failed answers take at least this long, so timing does not reveal real accounts.</summary>
    public static readonly TimeSpan FailureFloor = TimeSpan.FromMilliseconds(650);

    public async Task ThrowIfBlockedAsync(string employeeId, CancellationToken cancellationToken)
    {
        if (await CountAsync(ClientKey(employeeId), cancellationToken) >= PerClientLimit)
        {
            throw Blocked(ClientWindow);
        }

        if (await CountAsync(IdKey(employeeId), cancellationToken) >= PerIdLimit)
        {
            throw Blocked(IdWindow);
        }
    }

    public async Task RecordFailureAsync(string employeeId, CancellationToken cancellationToken)
    {
        await BumpAsync(ClientKey(employeeId), ClientWindow, cancellationToken);
        await BumpAsync(IdKey(employeeId), IdWindow, cancellationToken);
    }

    public Task ResetAsync(string employeeId, CancellationToken cancellationToken) =>
        SafelyAsync(ct => cache.RemoveAsync(ClientKey(employeeId), ct), cancellationToken);

    /// <summary>Waits out the rest of <see cref="FailureFloor"/> since <paramref name="started"/>.</summary>
    public async Task PadAsync(long started, CancellationToken cancellationToken)
    {
        var left = FailureFloor - Stopwatch.GetElapsedTime(started);
        if (left > TimeSpan.Zero)
        {
            await Task.Delay(left, clock, cancellationToken);
        }
    }

    private static AppException Blocked(TimeSpan window) =>
        new(StatusCodes.Status423Locked, AppConstants.ErrorCodes.AccountLocked)
        {
            RetryAfterSeconds = (int)window.TotalSeconds,
        };

    private string ClientIp => http.HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    // IDs are hashed so the cache never holds who was targeted.
    private string ClientKey(string employeeId) => $"signin:{SecretHelper.Hash(employeeId)}:{ClientIp}";

    private static string IdKey(string employeeId) => $"signin:{SecretHelper.Hash(employeeId)}";

    private async Task<int> CountAsync(string key, CancellationToken cancellationToken)
    {
        string? value = null;
        await SafelyAsync(async ct => value = await cache.GetStringAsync(key, ct), cancellationToken);
        return int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out var count) ? count : 0;
    }

    private Task BumpAsync(string key, TimeSpan window, CancellationToken cancellationToken) =>
        SafelyAsync(
            async ct =>
            {
                var count = await CountAsync(key, ct) + 1;
                await cache.SetStringAsync(
                    key,
                    count.ToString(CultureInfo.InvariantCulture),
                    new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = window },
                    ct);
            },
            cancellationToken);

    /// <summary>
    /// The cache (Redis in production) must never stop people signing in: if it is unreachable
    /// or slow, the throttle is skipped for that call and a warning is logged. The per-IP rate
    /// limiter still applies.
    /// </summary>
    private async Task SafelyAsync(Func<CancellationToken, Task> action, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(CacheTimeout);
        try
        {
            await action(timeout.Token);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogCacheUnavailable(logger, exception);
        }
    }

    private static readonly TimeSpan CacheTimeout = TimeSpan.FromSeconds(2);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Sign-in throttle skipped: the distributed cache is unavailable")]
    private static partial void LogCacheUnavailable(ILogger logger, Exception exception);
}
