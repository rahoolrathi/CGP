namespace CgbSteps.Api.Features.Auth.Entities;

public sealed class RefreshToken
{
    private RefreshToken()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public Guid DeviceId { get; private set; }

    public Device Device { get; private set; } = null!;

    public string TokenHash { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset? UsedAt { get; private set; }

    public static RefreshToken Create(Guid deviceId, string tokenHash, DateTimeOffset now, DateTimeOffset expiresAt) => new()
    {
        DeviceId = deviceId,
        TokenHash = tokenHash,
        CreatedAt = now,
        ExpiresAt = expiresAt,
    };
}
