using CgbSteps.Api.Common.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace CgbSteps.Api.Common.Jobs;

/// <summary>
/// Runs a background job on one API instance at a time, using a Postgres advisory lock.
/// The lock is transaction-scoped (pg_try_advisory_xact_lock) and held on its own connection for
/// the whole run, so it also works behind Neon's pooled (transaction-mode PgBouncer) endpoint,
/// where a session-level lock could be released on, or leak to, another server connection.
/// It is released when the run ends, fails or the process dies.
/// </summary>
public static class JobLock
{
    // Fixed keys, one per job. 0x4347425300 is "CGBS" so they don't clash with other apps' locks.
    public const long Badges = 0x43474253_01;
    public const long Rankings = 0x43474253_02;
    public const long Challenges = 0x43474253_03;
    public const long Maintenance = 0x43474253_04;
    public const long Announcements = 0x43474253_05;
    public const long DemoDay = 0x43474253_06;

    /// <summary>Returns false, without running the work, when another instance holds the lock.</summary>
    public static async Task<bool> TryRunAsync(
        IServiceScopeFactory scopes, long key, Func<IServiceProvider, CancellationToken, Task> work, CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var connectionString = scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.GetConnectionString();

        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        await using var command = new NpgsqlCommand("SELECT pg_try_advisory_xact_lock(@key)", connection, transaction);
        command.Parameters.AddWithValue("key", key);
        if (await command.ExecuteScalarAsync(cancellationToken) is not true)
        {
            return false;
        }

        await work(scope.ServiceProvider, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }
}
