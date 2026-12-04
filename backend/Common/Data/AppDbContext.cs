using CgbSteps.Api.Features.Activity.Entities;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Departments.Entities;
using CgbSteps.Api.Features.Employees.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Common.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Department> Departments => Set<Department>();

    public DbSet<Employee> Employees => Set<Employee>();

    public DbSet<DailyActivity> DailyActivities => Set<DailyActivity>();

    public DbSet<Account> Accounts => Set<Account>();

    public DbSet<VerificationCode> VerificationCodes => Set<VerificationCode>();

    public DbSet<Device> Devices => Set<Device>();

    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }

    internal static void Configure(DbContextOptionsBuilder options, string connectionString)
    {
        options
            .UseNpgsql(connectionString, npgsql => npgsql.EnableRetryOnFailure())
            .UseSnakeCaseNamingConvention();
    }
}
