namespace CgbSteps.Api.Features.Coins.Entities;

/// <summary>One line of the append-only coin ledger. Rows are never changed or deleted.</summary>
public sealed class CoinLedgerEntry
{
    private CoinLedgerEntry()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>Insert order, used for paging and for "newest first".</summary>
    public long Seq { get; private set; }

    public Guid EmployeeId { get; private set; }

    public CoinEntryKind Kind { get; private set; }

    /// <summary>Positive when earned, negative when spent. Never zero.</summary>
    public int Amount { get; private set; }

    public int BalanceAfter { get; private set; }

    public DateTimeOffset OccurredAt { get; private set; }

    /// <summary>Challenge, badge or colleague name, when the kind has one.</summary>
    public string? Subject { get; private set; }

    public int? Place { get; private set; }

    public int? Days { get; private set; }

    /// <summary>What this entry is for (for example "dailyGoal:2026-12-04"). Unique per employee and kind, so it pays once.</summary>
    public string? Ref { get; private set; }

    internal static CoinLedgerEntry Create(Guid employeeId, CoinPosting posting, int balanceAfter, DateTimeOffset now) => new()
    {
        EmployeeId = employeeId,
        Kind = posting.Kind,
        Amount = posting.Amount,
        BalanceAfter = balanceAfter,
        OccurredAt = now,
        Subject = posting.Subject,
        Place = posting.Place,
        Days = posting.Days,
        Ref = posting.Ref,
    };
}
