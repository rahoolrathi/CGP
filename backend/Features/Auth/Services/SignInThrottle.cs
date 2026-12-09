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
/// <item>A per-IP cap (20 failures in 15 minutes across all IDs) slows one network trying a
/// common password against many IDs. It never blocks a correct password, because colleagues
/// share office addresses: once over it, further *failures* answer 429 after a longer wait.</item>
/// <item>Unknown IDs are counted exactly like real ones, so the answers never differ.</item>
/// </list>
/// Counters live in the distributed cache (Redis when configured), so every instance agrees.
/// </summary>
public sealed partial class SignInThrottle(IDistributedCache cache, IHttpContextAccessor http, TimeProvider clock, ILogger<SignInThrottle> logger)
{
    public const int PerClientLimit = 5;
    public const int PerIdLimit = 30;
    public const int PerIpLimit = 20;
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

    /// <summary>
    /// Called after a wrong password: if this network has failed too often, the answer becomes a
    /// neutral 429 and waits <see cref="SprayDelay"/>, which caps guessing across many IDs.
    /// </summary>
    public async Task ThrowIfSprayingAsync(CancellationToken cancellationToken)
    {
        if (await CountAsync(IpKey, cancellationToken) < PerIpLimit)
        {
            return;
        }

        await Task.Delay(SprayDelay, clock, cancellationToken);
        throw new AppException(StatusCodes.Status429TooManyRequests, AppConstants.ErrorCodes.RateLimited)
        {
            RetryAfterSeconds = 60,
        };
    }

    private static readonly TimeSpan SprayDelay = TimeSpan.FromSeconds(3);

    public async Task RecordFailureAsync(string employeeId, CancellationToken cancellationToken)
    {
        await BumpAsync(ClientKey(employeeId), ClientWindow, cancellationToken);
        await BumpAsync(IdKey(employeeId), IdWindow, cancellationToken);
        await BumpAsync(IpKey, ClientWindow, cancellationToken);
    }

    public Task ResetAsync(string employeeId, CancellationToken cancellationToken) =>
        SafelyAsync(ct => cache.RemoveAsync(ClientKey(employeeId), ct), cancellationToken);

    /// <summary>
    /// Pads a failed answer to a common target: <see cref="FailureFloor"/>, or more when failures
    /// have recently been slower (a slow database or cache), so a real account's extra work never
    /// shows in the timing. The target follows a moving average of failure times (+25 %), so one
    /// slow outlier does not slow every later answer, and is capped at 2 s.
    /// </summary>
    public async Task PadAsync(long started, CancellationToken cancellationToken)
    {
        var spent = Stopwatch.GetElapsedTime(started);
        var target = TimeSpan.FromTicks(Math.Max(FailureFloor.Ticks, Interlocked.Read(ref targetTicks)));
        NoteDuration(spent);
        var left = target - spent;
        if (left > TimeSpan.Zero)
        {
            await Task.Delay(left, clock, cancellationToken);
        }
    }

    private static long targetTicks;
    private static readonly long MaxPadTicks = TimeSpan.FromSeconds(2).Ticks;

    private static void NoteDuration(TimeSpan spent)
    {
        var sample = Math.Min((long)(spent.Ticks * 1.25), MaxPadTicks);
        long current, next;
        do
        {
            current = Interlocked.Read(ref targetTicks);
            next = current == 0 ? sample : (long)((current * 0.9) + (sample * 0.1));
        }
        while (Interlocked.CompareExchange(ref targetTicks, next, current) != current);
    }

    private static AppException Blocked(TimeSpan window) =>
        new(StatusCodes.Status423Locked, AppConstants.ErrorCodes.AccountLocked)
        {
            RetryAfterSeconds = (int)window.TotalSeconds,
        };

    private string ClientIp => http.HttpContext?.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    // IDs are hashed so the cache never holds who was targeted.
    private string ClientKey(string employeeId) => $"signin:{SecretHelper.Hash(employeeId)}:{ClientIp}";

    private string IpKey => $"signin-ip:{ClientIp}";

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
    /// Last line of defence: the cache already falls back to memory when Redis fails (see
    /// ResilientDistributedCache), so this only catches something unexpected, which must not
    /// stop people signing in. The per-IP rate limiter still applies then.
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
