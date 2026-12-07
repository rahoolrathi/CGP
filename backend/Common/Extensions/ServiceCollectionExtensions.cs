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

        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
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
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
                RateLimitPartition.GetFixedWindowLimiter(
                    context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = permitLimit,
                        Window = TimeSpan.FromMinutes(1),
                    }));
            options.AddAuthRateLimit(configuration);
        });

        return services;
    }
}
