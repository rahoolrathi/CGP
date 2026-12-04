namespace CgbSteps.Api.Features.Auth.Entities;

/// <summary>An emailed code. Once verified it turns into a single-use ticket for the next step.</summary>
public sealed class VerificationCode
{
    public const int MaxAttempts = 5;
    public static readonly TimeSpan CodeLifetime = TimeSpan.FromMinutes(10);
    public static readonly TimeSpan TicketLifetime = TimeSpan.FromMinutes(15);

    private VerificationCode()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public Guid EmployeeId { get; private set; }

    public CodePurpose Purpose { get; private set; }

    public string CodeHash { get; private set; } = string.Empty;

    public int Attempts { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset? VerifiedAt { get; private set; }

    public string? TicketHash { get; private set; }

    public DateTimeOffset? TicketExpiresAt { get; private set; }

    public DateTimeOffset? TicketUsedAt { get; private set; }

    public static VerificationCode Create(Guid id, Guid employeeId, CodePurpose purpose, string codeHash, DateTimeOffset now) => new()
    {
        Id = id,
        EmployeeId = employeeId,
        Purpose = purpose,
        CodeHash = codeHash,
        CreatedAt = now,
        ExpiresAt = now + CodeLifetime,
    };

    public bool CanVerify(DateTimeOffset now) => VerifiedAt is null && Attempts < MaxAttempts && ExpiresAt > now;

    public void RecordWrongAttempt() => Attempts++;

    public void Verify(string ticketHash, DateTimeOffset now)
    {
        VerifiedAt = now;
        TicketHash = ticketHash;
        TicketExpiresAt = now + TicketLifetime;
    }

    public bool IsTicketValid(DateTimeOffset now) => TicketUsedAt is null && TicketExpiresAt > now;

    public void UseTicket(DateTimeOffset now) => TicketUsedAt = now;

    /// <summary>Called when a newer code is sent, so only the latest code works.</summary>
    public void Expire(DateTimeOffset now)
    {
        if (ExpiresAt > now)
        {
            ExpiresAt = now;
        }
    }
}
