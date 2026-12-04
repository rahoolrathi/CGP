using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Common.Data;

public static class DbContextExtensions
{
    /// <summary>Runs the work in one transaction, retried as a whole on transient errors.</summary>
    public static Task<T> InTransactionAsync<T>(
        this AppDbContext db,
        Func<CancellationToken, Task<T>> work,
        CancellationToken cancellationToken) =>
        db.Database.CreateExecutionStrategy().ExecuteAsync(
            work,
            async (_, state, ct) =>
            {
                db.ChangeTracker.Clear();
                await using var transaction = await db.Database.BeginTransactionAsync(ct);
                var result = await state(ct);
                await db.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
                return result;
            },
            verifySucceeded: null,
            cancellationToken);

    /// <summary>Locks the employee row until the transaction ends, so per-employee totals stay consistent.</summary>
    public static Task LockEmployeeAsync(this AppDbContext db, Guid employeeId, CancellationToken cancellationToken) =>
        db.Database.ExecuteSqlAsync($"SELECT 1 FROM employees WHERE id = {employeeId} FOR UPDATE", cancellationToken);
}
