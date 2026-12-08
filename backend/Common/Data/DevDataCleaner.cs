using CgbSteps.Api.Features.Auth.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Common.Data;

/// <summary>
/// Development only: removes demo activity (steps, challenges, kudos, coins, badges earned,
/// notifications, water, rankings) and employee sign-ups, keeping the roster (departments and
/// employees), badge and coin settings, admin accounts and the audit log.
/// Run with: dotnet run -- clean-data            (reports what would go)
///           dotnet run -- clean-data --confirm  (deletes it)
/// Add --all-accounts to remove admin accounts too (their MFA goes with them); then make the
/// next admin with make-admin after they sign up.
/// </summary>
public sealed partial class DevDataCleaner(AppDbContext db, IHostEnvironment environment, ILogger<DevDataCleaner> logger)
{
    /// <summary>Per-employee and demo tables, children before parents.</summary>
    private static readonly string[] Tables =
    [
        "kudos_reports", "kudos_reactions", "kudos_comments", "kudos_recipients", "kudos_coin_events", "kudos_posts",
        "challenge_reminders", "challenge_standings", "challenge_participants", "challenges",
        "person_rankings", "department_rankings",
        "employee_badges", "announcement_receipts", "announcements", "notifications", "notification_preferences",
        "water_entries", "water_settings", "calorie_entries", "calorie_settings", "support_reports",
        "coin_ledger", "daily_activities", "employee_profiles",
        "idempotency_records", "verification_codes",
    ];

    public async Task RunAsync(bool confirm, bool allAccounts, CancellationToken cancellationToken)
    {
        if (!environment.IsDevelopment())
        {
            throw new InvalidOperationException("Data can only be cleaned in Development.");
        }

        var existing = (await db.Database
            .SqlQueryRaw<string>("SELECT table_name AS \"Value\" FROM information_schema.tables WHERE table_schema = current_schema()")
            .ToListAsync(cancellationToken)).ToHashSet();
        var tables = Tables.Where(existing.Contains).ToList();

        foreach (var table in tables)
        {
            // Table names come from the fixed list above, never from input.
#pragma warning disable EF1002
            var count = await db.Database.SqlQueryRaw<long>($"SELECT count(*) AS \"Value\" FROM \"{table}\"").SingleAsync(cancellationToken);
#pragma warning restore EF1002
            LogTable(logger, table, count);
        }

        var employeeAccounts = allAccounts ? db.Accounts : db.Accounts.Where(a => a.Role != AccountRole.Admin);
        var accountIds = employeeAccounts.Select(a => a.Id);
        var accountCount = await employeeAccounts.LongCountAsync(cancellationToken);
        var deviceCount = await db.Devices.LongCountAsync(d => accountIds.Contains(d.AccountId), cancellationToken);
        LogTable(logger, allAccounts ? "accounts (all, admins too)" : "accounts (employees, admins kept)", accountCount);
        LogTable(logger, "devices of those accounts", deviceCount);

        if (!confirm)
        {
            LogDryRun(logger);
            return;
        }

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            foreach (var table in tables)
            {
#pragma warning disable EF1002
                await db.Database.ExecuteSqlRawAsync($"DELETE FROM \"{table}\"", cancellationToken);
#pragma warning restore EF1002
            }

            await db.RefreshTokens.Where(t => db.Devices.Any(d => d.Id == t.DeviceId && accountIds.Contains(d.AccountId))).ExecuteDeleteAsync(cancellationToken);
            await db.Devices.Where(d => accountIds.Contains(d.AccountId)).ExecuteDeleteAsync(cancellationToken);
            await employeeAccounts.ExecuteDeleteAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        });
        LogDone(logger);
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "{Table}: {Count} rows")]
    private static partial void LogTable(ILogger logger, string table, long count);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Nothing deleted. Run again with --confirm to delete the rows above.")]
    private static partial void LogDryRun(ILogger logger);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Demo data removed. Roster, settings, admin accounts and audit log kept.")]
    private static partial void LogDone(ILogger logger);
}
