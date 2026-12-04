namespace CgbSteps.Api.Features.Auth.Entities;

/// <summary>One signed-in session (phone or browser). Its refresh tokens form one rotation family.</summary>
public sealed class Device
{
    public const int NameMaxLength = 80;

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

    public static Device Create(Guid accountId, string name, DateTimeOffset now) => new()
    {
        AccountId = accountId,
        Name = name,
        CreatedAt = now,
        LastActiveAt = now,
    };

    public void Touch(DateTimeOffset now) => LastActiveAt = now;

    public void Revoke(DateTimeOffset now) => RevokedAt ??= now;
}
