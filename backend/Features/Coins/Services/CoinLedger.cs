using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Coins.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Coins.Services;

public sealed class CoinLedger(AppDbContext db, IRealtime realtime, TimeProvider clock) : ICoinLedger
{
    public const string BalanceEvent = "wallet.balance";

    private readonly Dictionary<Guid, int> balances = [];
    private readonly HashSet<Guid> locked = [];

    public async Task<int> BalanceAsync(Guid employeeId, CancellationToken cancellationToken) =>
        await db.Set<CoinLedgerEntry>().Where(e => e.EmployeeId == employeeId).SumAsync(e => e.Amount, cancellationToken);

    public async Task<CoinSettings> SettingsAsync(CancellationToken cancellationToken) =>
        await db.Set<CoinSettings>().AsNoTracking().FirstOrDefaultAsync(s => s.Id == CoinSettings.SingletonId, cancellationToken) ?? new CoinSettings();

    public async Task<T> RunAsync<T>(Func<CancellationToken, Task<T>> work, CancellationToken cancellationToken)
    {
        var result = await db.InTransactionAsync(
            ct =>
            {
                balances.Clear();
                locked.Clear();
                return work(ct);
            },
            cancellationToken);

        foreach (var (employeeId, balance) in balances)
        {
            await realtime.SendToUserAsync(employeeId, BalanceEvent, new { balance }, cancellationToken);
        }

        return result;
    }

    public async Task LockAsync(IEnumerable<Guid> employeeIds, CancellationToken cancellationToken)
    {
        RequireTransaction();
        foreach (var id in employeeIds.Distinct().Order())
        {
            if (locked.Add(id))
            {
                await db.LockEmployeeAsync(id, cancellationToken);
            }
        }
    }

    public async Task<CoinLedgerEntry> PostAsync(Guid employeeId, CoinPosting posting, CancellationToken cancellationToken)
    {
        RequireTransaction();
        await LockAsync([employeeId], cancellationToken);

        if (!balances.TryGetValue(employeeId, out var balance))
        {
            balance = await BalanceAsync(employeeId, cancellationToken);
        }

        var after = balance + posting.Amount;
        if (posting.Amount == 0 || after < 0)
        {
            throw new AppException(StatusCodes.Status409Conflict, AppConstants.ErrorCodes.NotEnoughCoins);
        }

        var entry = CoinLedgerEntry.Create(employeeId, posting, after, clock.GetUtcNow());
        db.Add(entry);

        // Saved one by one so the ledger order (Seq) matches the order of the lines.
        await db.SaveChangesAsync(cancellationToken);
        balances[employeeId] = after;
        return entry;
    }

    public Task<bool> HasRefAsync(Guid employeeId, CoinEntryKind kind, string reference, CancellationToken cancellationToken) =>
        db.Set<CoinLedgerEntry>().AnyAsync(e => e.EmployeeId == employeeId && e.Kind == kind && e.Ref == reference, cancellationToken);

    private void RequireTransaction()
    {
        if (db.Database.CurrentTransaction is null)
        {
            throw new InvalidOperationException("Coin changes must run inside ICoinLedger.RunAsync.");
        }
    }
}
