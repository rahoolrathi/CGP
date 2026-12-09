using System.Net;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Options;

namespace CgbSteps.Api.Common.Middleware;

/// <summary>
/// Behind Railway's edge, X-Forwarded-For can end in an internal proxy hop that changes from
/// request to request, which split the sign-in counters into several buckets (QA-72). Railway's
/// edge sets X-Real-IP to the connecting client, so when we trust the proxy that header wins.
/// The first proxied request logs how the address was resolved (no addresses are logged).
/// </summary>
public sealed partial class ClientIpMiddleware(
    RequestDelegate next,
    IOptions<ForwardedHeadersOptions> forwarded,
    ILogger<ClientIpMiddleware> logger)
{
    private readonly bool behindProxy = forwarded.Value.ForwardedHeaders != ForwardedHeaders.None;
    private int logged;

    public Task InvokeAsync(HttpContext context)
    {
        if (!behindProxy)
        {
            return next(context);
        }

        var realIp = context.Request.Headers["X-Real-IP"].ToString();
        var usedRealIp = IPAddress.TryParse(realIp.Trim(), out var address);
        if (usedRealIp)
        {
            context.Connection.RemoteIpAddress = address;
        }

        if (logger.IsEnabled(LogLevel.Information) && Interlocked.Exchange(ref logged, 1) == 0)
        {
            var hops = context.Request.Headers["X-Forwarded-For"].ToString()
                .Split(',', StringSplitOptions.RemoveEmptyEntries).Length;
            var remote = context.Connection.RemoteIpAddress;
            var isPrivate = remote is not null && IsPrivate(remote);
            LogResolution(logger, usedRealIp, hops, isPrivate);
        }

        return next(context);
    }

    private static bool IsPrivate(IPAddress ip)
    {
        if (IPAddress.IsLoopback(ip))
        {
            return true;
        }

        if (ip.IsIPv4MappedToIPv6)
        {
            ip = ip.MapToIPv4();
        }

        var b = ip.GetAddressBytes();
        return ip.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork
            ? b[0] == 10 || (b[0] == 172 && b[1] >= 16 && b[1] <= 31) || (b[0] == 192 && b[1] == 168) || (b[0] == 100 && b[1] >= 64 && b[1] <= 127)
            : ip.IsIPv6UniqueLocal || ip.IsIPv6LinkLocal;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Client IP resolution: X-Real-IP used={UsedRealIp}, X-Forwarded-For hops={Hops}, resolved address is private={IsPrivate}")]
    private static partial void LogResolution(ILogger logger, bool usedRealIp, int hops, bool isPrivate);
}
