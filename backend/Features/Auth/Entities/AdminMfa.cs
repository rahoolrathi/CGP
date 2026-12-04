namespace CgbSteps.Api.Features.Auth.Entities;

/// <summary>An admin's TOTP secret, encrypted at rest. Not enabled until the first code is confirmed.</summary>
public sealed class AdminMfa
{
    public Guid AccountId { get; set; }

    public string SecretCipher { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? EnabledAt { get; set; }

    /// <summary>Last accepted 30-second step, so a code can't be replayed.</summary>
    public long LastStep { get; set; }
}

public sealed class RecoveryCode
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid AccountId { get; set; }

    public string CodeHash { get; set; } = string.Empty;

    public DateTimeOffset? UsedAt { get; set; }
}

/// <summary>Issued after a correct admin password; exchanged for a session once the TOTP code is right.</summary>
public sealed class MfaChallenge
{
    public const int MaxAttempts = 5;
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);

    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid AccountId { get; set; }

    public string TicketHash { get; set; } = string.Empty;

    public DateTimeOffset ExpiresAt { get; set; }

    public int Attempts { get; set; }

    public DateTimeOffset? UsedAt { get; set; }

    public bool IsUsable(DateTimeOffset now) => UsedAt is null && ExpiresAt > now && Attempts < MaxAttempts;
}
