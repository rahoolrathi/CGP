using CgbSteps.Api.Common.Caching;
using System.Threading.RateLimiting;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Interfaces;
using CgbSteps.Api.Features.Auth.Repositories;
using CgbSteps.Api.Features.Auth.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;

namespace CgbSteps.Api.Common.Extensions;

internal static class AuthExtensions
{
    public static IServiceCollection AddAuth(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        var signingKey = JwtSigningKey.Load(configuration, environment);
        services.AddSingleton(signingKey);
        services.AddScoped<IAuthRepository, AuthRepository>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddHttpContextAccessor();
        services.AddScoped<SignInThrottle>();
        services.AddScoped<ITokenService, TokenService>();
        services.AddScoped<MakeAdminCommand>();
        services.AddScoped<CgbSteps.Api.Features.Employees.Services.RenameEmployeeIdCommand>();
        services.AddScoped<CgbSteps.Api.Features.Employees.Services.ListNonNumericIdsCommand>();
        services.AddScoped<Features.Employees.Services.AddEmployeeCommand>();
        services.AddMemoryCache();
        services.AddSingleton<DeviceSessionGuard>();
        services.AddSingleton(sp => MfaSecretProtector.Load(configuration, environment, sp.GetRequiredService<ILogger<MfaSecretProtector>>()));
        services.AddScoped<AdminMfaService>();
        services.AddSingleton<WorkEmailPolicy>();
        if (BrevoSettings.Load(configuration) is { } brevo)
        {
            services.AddSingleton(brevo);
            services.AddHttpClient<IEmailSender, BrevoEmailSender>(http =>
            {
                http.BaseAddress = new Uri("https://api.brevo.com/");
                http.Timeout = TimeSpan.FromSeconds(15);
            });
        }
        else if (SmtpSettings.Load(configuration) is { } smtp)
        {
            services.AddSingleton(smtp);
            services.AddSingleton<IEmailSender, SmtpEmailSender>();
        }
        else
        {
            services.AddSingleton<IEmailSender, LogEmailSender>();
        }

        services.AddHttpClient<IBreachedPasswordChecker, PwnedPasswordsChecker>(http =>
        {
            http.BaseAddress = new Uri(configuration["PwnedPasswords:BaseUrl"] ?? "https://api.pwnedpasswords.com/");
            http.Timeout = TimeSpan.FromSeconds(3);
            http.DefaultRequestHeaders.UserAgent.ParseAdd("CgbSteps-Api");
        }).RemoveAllLoggers();

        services.AddAuthentication().AddJwtBearer(options =>
        {
            options.MapInboundClaims = false;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = configuration["Auth:Issuer"],
                ValidAudience = configuration["Auth:Audience"],
                IssuerSigningKey = signingKey.Key,
                ValidAlgorithms = [SecurityAlgorithms.EcdsaSha256],
                NameClaimType = AuthClaims.Subject,
                RoleClaimType = AuthClaims.Role,
                ClockSkew = TimeSpan.FromSeconds(30),
            };
            options.Events = new()
            {
                OnMessageReceived = ReadTokenFromHubQueryOrCookie,
                OnTokenValidated = context => context.HttpContext.RequestServices.GetRequiredService<DeviceSessionGuard>().ValidateAsync(context),
            };
        });

        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(AuthPolicies.Admin, policy => policy.RequireRole(nameof(AccountRole.Admin)))
            .AddPolicy(AuthPolicies.SelfOrAdmin, policy => policy.RequireAssertion(IsSelfOrAdmin));

        services.AddCaching(configuration, services.AddSignalR());
        services.AddSingleton<IRealtime, Realtime.Realtime>();

        return services;
    }

    public static RateLimiterOptions AddAuthRateLimit(this RateLimiterOptions options, IConfiguration configuration)
    {
        var permitLimit = configuration.GetValue("RateLimiting:AuthPermitsPerMinute", 20);
        options.AddPolicy(AuthPolicies.AuthRateLimit, context =>
            RateLimitPartition.GetSlidingWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new SlidingWindowRateLimiterOptions { PermitLimit = permitLimit, Window = TimeSpan.FromMinutes(1), SegmentsPerWindow = 6 }));

        var writes = configuration.GetValue("RateLimiting:WritesPerMinute", 30);
        options.AddPolicy(AuthPolicies.WriteRateLimit, context =>
            RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirst(AuthClaims.Subject)?.Value ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = writes, Window = TimeSpan.FromMinutes(1) }));
        return options;
    }

    /// <summary>Phones send a bearer header; SignalR sends ?access_token=; the admin web sends a cookie.</summary>
    private static Task ReadTokenFromHubQueryOrCookie(Microsoft.AspNetCore.Authentication.JwtBearer.MessageReceivedContext context)
    {
        var request = context.Request;
        if (request.Headers.Authorization.Count > 0)
        {
            return Task.CompletedTask;
        }

        if (request.Path.StartsWithSegments(RealtimeHub.Path) && request.Query["access_token"] is { Count: > 0 } query)
        {
            context.Token = query.ToString();
        }
        else if (request.Cookies[AuthCookies.Access] is { Length: > 0 } cookie)
        {
            context.Token = cookie;
        }

        return Task.CompletedTask;
    }

    private static bool IsSelfOrAdmin(AuthorizationHandlerContext context)
    {
        if (context.User.IsInRole(nameof(AccountRole.Admin)))
        {
            return true;
        }

        return context.Resource is HttpContext http
            && Guid.TryParse(http.GetRouteValue("employeeId")?.ToString(), out var employeeId)
            && Guid.TryParse(context.User.FindFirst(AuthClaims.Subject)?.Value, out var signedIn)
            && employeeId == signedIn;
    }
}
