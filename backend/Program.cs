using CgbSteps.Api.Features.Employees.Services;
using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Extensions;
using CgbSteps.Api.Common.Storage;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Services;
using CgbSteps.Api.Features.Notifications.Push;
using Serilog;

// Load settings from backend/.env (if the file exists) into environment variables.
DotNetEnv.Env.TraversePath().NoClobber().Load();

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console(formatProvider: CultureInfo.InvariantCulture)
    .CreateBootstrapLogger();

try
{
    // Prints the hash for a new password: dotnet run -- hash-password
    if (args.Contains("hash-password"))
    {
        Console.Write("New password: ");
        var password = Console.ReadLine();

        if (string.IsNullOrWhiteSpace(password))
        {
            Console.WriteLine("Password cannot be empty.");
            return 1;
        }

        Console.WriteLine(PasswordHasher.Hash(password));
        return 0;
    }

    var builder = WebApplication.CreateBuilder(args);

    builder.AddLogging();
    builder.Services
        .AddDatabase(builder.Configuration)
        .AddRepositories()
        .AddAppServices()
        .AddFeatures()
        .AddTranslation(builder.Configuration)
        .AddPush(builder.Configuration)
        .AddPhotoStorage(builder.Configuration)
        .AddApiInfrastructure(builder.Configuration)
        .AddAuth(builder.Configuration, builder.Environment);

    var app = builder.Build();

    if (args.Contains("migrate"))
    {
        await app.Services.GetRequiredService<DatabaseMigrator>().MigrateAsync(CancellationToken.None);
        return 0;
    }

    if (args.Contains("seed"))
    {
        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<DevDataSeeder>().SeedAsync(CancellationToken.None);
        await scope.ServiceProvider.GetRequiredService<DevDemoSeeder>().SeedAsync(CancellationToken.None);
        return 0;
    }

    if (args.Length >= 1 && args[0] == "demo-fill")
    {
        await using var scope = app.Services.CreateAsyncScope();
        var done = await scope.ServiceProvider.GetRequiredService<DemoFillCommand>().RunAsync(args[1..], CancellationToken.None);
        return done ? 0 : 1;
    }

    if (args.Contains("clean-data"))
    {
        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<DevDataCleaner>().RunAsync(args.Contains("--confirm"), args.Contains("--all-accounts"), args.Contains("--roster"), CancellationToken.None);
        return 0;
    }

    if (args.Length == 5 && args[0] == "add-employee")
    {
        await using var scope = app.Services.CreateAsyncScope();
        var done = await scope.ServiceProvider.GetRequiredService<AddEmployeeCommand>().RunAsync(args[1], args[2], args[3], args[4], CancellationToken.None);
        return done ? 0 : 1;
    }

    if (args.Length == 1 && args[0] == "list-non-numeric-ids")
    {
        await using var scope = app.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<CgbSteps.Api.Features.Employees.Services.ListNonNumericIdsCommand>().RunAsync(CancellationToken.None) ? 0 : 1;
    }

    if (args.Length == 3 && args[0] == "rename-employee-id")
    {
        await using var scope = app.Services.CreateAsyncScope();
        var done = await scope.ServiceProvider.GetRequiredService<CgbSteps.Api.Features.Employees.Services.RenameEmployeeIdCommand>().RunAsync(args[1], args[2], CancellationToken.None);
        return done ? 0 : 1;
    }

    if (args.Length == 2 && args[0] == "make-admin")
    {
        await using var scope = app.Services.CreateAsyncScope();
        var done = await scope.ServiceProvider.GetRequiredService<MakeAdminCommand>().RunAsync(args[1], CancellationToken.None);
        return done ? 0 : 1;
    }

    app.UseApiPipeline();
    await app.RunAsync();
    return 0;
}
catch (Exception ex) when (ex is not HostAbortedException)
{
    Log.Fatal(ex, "Host terminated unexpectedly");
    return 1;
}
finally
{
    await Log.CloseAndFlushAsync();
}

public partial class Program;