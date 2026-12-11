using CgbSteps.Api.Features.Auth.Helpers;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Middleware;
using CgbSteps.Api.Features.Activity.Interfaces;
using CgbSteps.Api.Features.Activity.Repositories;
using CgbSteps.Api.Features.Activity.Services;
using CgbSteps.Api.Features.Departments.Interfaces;
using CgbSteps.Api.Features.Departments.Repositories;
using CgbSteps.Api.Features.Departments.Services;
using CgbSteps.Api.Features.Employees.Interfaces;
using CgbSteps.Api.Features.Employees.Repositories;
using CgbSteps.Api.Features.Employees.Services;
using CgbSteps.Api.Features.SystemInfo.Interfaces;
using CgbSteps.Api.Features.SystemInfo.Services;
using Microsoft.AspNetCore.HttpOverrides;
using Serilog;

namespace CgbSteps.Api.Common.Extensions;

internal static class ServiceCollectionExtensions
{
    /// <summary>Any of these set means we run behind Railway's proxy (trust its X-Forwarded-For).</summary>
    private static readonly string[] RailwayVariables =
        ["RAILWAY_ENVIRONMENT", "RAILWAY_ENVIRONMENT_NAME", "RAILWAY_PROJECT_ID", "RAILWAY_SERVICE_ID"];

    public static WebApplicationBuilder AddLogging(this WebApplicationBuilder builder)
    {
        builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);
        builder.Host.UseSerilog((context, logger) => logger.ReadFrom.Configuration(context.Configuration));
        return builder;
    }

    public static IServiceCollection AddDatabase(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetDatabaseConnectionString(AppConstants.DatabaseKeys.App);

        services.AddDbContext<AppDbContext>(options => AppDbContext.Configure(options, connectionString));
        services.AddHealthChecks().AddDbContextCheck<AppDbContext>("database", tags: [AppConstants.ReadyHealthTag]);
        services.AddTransient<DatabaseMigrator>();
        services.AddScoped<DevDataSeeder>();
        services.AddScoped<DevDemoSeeder>();
        services.AddScoped<DevDataCleaner>();
        services.AddScoped<DemoFillCommand>();

        return services;
    }

    public static IServiceCollection AddAppServices(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddScoped<ISystemService, SystemService>();
        services.AddScoped<IDepartmentService, DepartmentService>();
        services.AddScoped<IEmployeeService, EmployeeService>();
        services.AddScoped<IEmployeeImportService, EmployeeImportService>();
        services.AddScoped<IActivityService, ActivityService>();
        services.AddSingleton<Features.Activity.Helpers.StepSourcePolicy>();
        return services;
    }

    public static IServiceCollection AddRepositories(this IServiceCollection services)
    {
        services.AddScoped<IDepartmentRepository, DepartmentRepository>();
        services.AddScoped<IEmployeeRepository, EmployeeRepository>();
        services.AddScoped<IActivityRepository, ActivityRepository>();
        return services;
    }

    public static IServiceCollection AddApiInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddControllers().AddJsonOptions(options =>
            options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false)));
        services.AddProblemDetails(options => options.CustomizeProblemDetails = ProblemDetailsHelper.AddCodeAndTraceId);
        services.AddExceptionHandler<GlobalExceptionHandler>();
        services.AddOpenApi();

        // Behind Railway's edge the client IP arrives in X-Forwarded-For. Only the last hop (the
        // one the edge appended) is used, so a client cannot choose its own IP by sending the
        // header. With no proxy in front (TRUST_PROXY unset, e.g. local runs), the header is ignored.
        var onRailway = RailwayVariables.Any(name => !string.IsNullOrEmpty(configuration[name]));
        var behindProxy = configuration.GetValue("TRUST_PROXY", onRailway);
        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = behindProxy
                ? ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
                : ForwardedHeaders.None;
            options.ForwardLimit = 1;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
        });

        services.AddHsts(options =>
        {
            options.MaxAge = TimeSpan.FromDays(365);
            options.IncludeSubDomains = true;
        });

        services.AddCors(options => options.AddPolicy(AppConstants.AdminWebCorsPolicy, policy => policy
            .WithOrigins(configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
            .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE")
            .WithHeaders("Content-Type", "Authorization", "X-CSRF-Token", "Idempotency-Key")
            .AllowCredentials()));

        services.AddRateLimiter(options =>
        {
            var permitLimit = configuration.GetValue("RateLimiting:PermitsPerMinute", 120);
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            // Signed-in callers are limited per person (a whole office shares one NAT IP);
            // anonymous ones per IP. A sliding window has no burst at the window edge.
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
                RateLimitPartition.GetSlidingWindowLimiter(
                    context.User.FindFirst(AuthClaims.Subject)?.Value is { } subject
                        ? $"user:{subject}"
                        : $"ip:{context.Connection.RemoteIpAddress}",
                    _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = permitLimit,
                        Window = TimeSpan.FromMinutes(1),
                        SegmentsPerWindow = 6,
                    }));
            options.OnRejected = (context, _) =>
            {
                var seconds = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retry)
                    ? (int)Math.Ceiling(retry.TotalSeconds)
                    : 60;
                context.HttpContext.Response.Headers.RetryAfter = seconds.ToString(CultureInfo.InvariantCulture);
                return ValueTask.CompletedTask;
            };
            options.AddAuthRateLimit(configuration);
        });

        return services;
    }
}
