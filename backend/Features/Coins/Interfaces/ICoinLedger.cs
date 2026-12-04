using CgbSteps.Api.Features.Coins.Entities;

namespace CgbSteps.Api.Features.Coins.Interfaces;

public interface ICoinLedger
{
    Task<int> BalanceAsync(Guid employeeId, CancellationToken cancellationToken);

    Task<CoinSettings> SettingsAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Runs the work in one transaction. Inside it, PostAsync adds ledger lines; after commit,
    /// every employee whose balance changed gets a "wallet.balance" push.
    /// </summary>
    Task<T> RunAsync<T>(Func<CancellationToken, Task<T>> work, CancellationToken cancellationToken);

    /// <summary>Locks the employees (in a fixed order, so two transactions can't deadlock).</summary>
    Task LockAsync(IEnumerable<Guid> employeeIds, CancellationToken cancellationToken);

    /// <summary>Adds a ledger line. Throws notEnoughCoins if the balance would go below zero. Only inside RunAsync.</summary>
    Task<CoinLedgerEntry> PostAsync(Guid employeeId, CoinPosting posting, CancellationToken cancellationToken);

    Task<bool> HasRefAsync(Guid employeeId, CoinEntryKind kind, string reference, CancellationToken cancellationToken);
}
