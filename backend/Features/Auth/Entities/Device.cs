namespace CgbSteps.Api.Features.Auth.Entities;

/// <summary>One signed-in session (phone or browser). Its refresh tokens form one rotation family.</summary>
public sealed class Device
{
    public const int NameMaxLength = 80;
    public const int PushTokenMaxLength = 512;

    private Device()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public Guid AccountId { get; private set; }

    public Account Account { get; private set; } = null!;

    public string Name { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset LastActiveAt { get; private set; }

    public DateTimeOffset? RevokedAt { get; private set; }

    /// <summary>An admin web session, opened with password and TOTP. Only these may act as admin.</summary>
    public bool IsAdminSession { get; private set; }

    /// <summary>Last time a TOTP code was entered in this session; destructive admin actions need a recent one.</summary>
    public DateTimeOffset? StepUpAt { get; private set; }

    /// <summary>The phone's FCM registration token, set by the app once notifications are allowed.</summary>
    public string? PushToken { get; private set; }

    /// <summary>"en" or "ar": the language push texts are sent in for this phone.</summary>
    public string? PushLanguage { get; private set; }

    public static Device Create(Guid accountId, string name, DateTimeOffset now, bool isAdminSession = false) => new()
    {
        AccountId = accountId,
        Name = name,
        CreatedAt = now,
        LastActiveAt = now,
        IsAdminSession = isAdminSession,
    };

    public void MarkStepUp(DateTimeOffset now) => StepUpAt = now;

    public void Touch(DateTimeOffset now) => LastActiveAt = now;

    public void Revoke(DateTimeOffset now)
    {
        RevokedAt ??= now;
        PushToken = null;
    }

    public void SetPush(string? token, string? language)
    {
        PushToken = token;
        PushLanguage = token is null ? null : language;
    }
}
