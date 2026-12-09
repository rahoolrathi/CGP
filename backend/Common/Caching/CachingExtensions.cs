using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Caching.StackExchangeRedis;
using Microsoft.Extensions.Options;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Caching.Hybrid;
using StackExchange.Redis;

namespace CgbSteps.Api.Common.Caching;

/// <summary>
/// Shared caching. HybridCache keeps a fast in-process copy (L1) and, when REDIS_URL is set,
/// a shared Redis copy (L2) so every API instance sees the same entries and invalidations.
/// Redis also carries SignalR messages between instances, so a live update raised on one
/// instance reaches phones connected to another. Without REDIS_URL (local development) it
/// falls back to memory only.
/// </summary>
public static class CachingExtensions
{
    public static IServiceCollection AddCaching(this IServiceCollection services, IConfiguration configuration, ISignalRServerBuilder signalR)
    {
        services.AddHybridCache(options =>
        {
            options.DefaultEntryOptions = new HybridCacheEntryOptions
            {
                Expiration = TimeSpan.FromMinutes(10),
                LocalCacheExpiration = TimeSpan.FromMinutes(1),
            };
        });

        if (RedisUrl.Parse(configuration["REDIS_URL"]) is { } redis)
        {
            services.AddStackExchangeRedisCache(options =>
            {
                options.ConfigurationOptions = redis;
                options.InstanceName = "cgb:";
            });
            // Decorate it: a Redis outage must degrade to cache misses, never to 500s.
            services.AddSingleton<IDistributedCache>(sp => new ResilientDistributedCache(
                new RedisCache(sp.GetRequiredService<IOptions<RedisCacheOptions>>()),
                new MemoryDistributedCache(Options.Create(new MemoryDistributedCacheOptions())),
                sp.GetRequiredService<ILogger<ResilientDistributedCache>>(),
                sp.GetRequiredService<TimeProvider>()));
            signalR.AddStackExchangeRedis(options =>
            {
                options.Configuration = redis.Clone();
                options.Configuration.ChannelPrefix = RedisChannel.Literal("cgb-signalr");
            });
        }
        else
        {
            // Counters such as sign-in throttling still need a store; memory is per instance.
            services.AddDistributedMemoryCache();
        }

        return services;
    }
}

/// <summary>Reads a redis:// or rediss:// URL (as Railway gives it) into client options.</summary>
public static class RedisUrl
{
    public static ConfigurationOptions? Parse(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return null;
        }

        if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri) || (uri.Scheme != "redis" && uri.Scheme != "rediss"))
        {
            // Already in StackExchange format, e.g. "host:6379,password=...".
            return ConfigurationOptions.Parse(url);
        }

        var options = new ConfigurationOptions
        {
            Ssl = uri.Scheme == "rediss",
            AbortOnConnectFail = false,
            ConnectRetry = 3,
            ConnectTimeout = 5000,
            SyncTimeout = 2000,
            AsyncTimeout = 2000,
        };
        options.EndPoints.Add(uri.Host, uri.IsDefaultPort ? 6379 : uri.Port);

        var userInfo = Uri.UnescapeDataString(uri.UserInfo);
        if (userInfo.Length > 0)
        {
            var colon = userInfo.IndexOf(':', StringComparison.Ordinal);
            if (colon < 0)
            {
                options.Password = userInfo;
            }
            else
            {
                var user = userInfo[..colon];
                options.User = user.Length == 0 || user == "default" ? null : user;
                options.Password = userInfo[(colon + 1)..];
            }
        }

        return options;
    }
}

/// <summary>Cache keys and tags, in one place so writers know what to invalidate.</summary>
public static class CacheKeys
{
    public const string RankingsTag = "rankings";

    public static string DepartmentRanking(string period) => $"rankings:departments:{period}";
}
