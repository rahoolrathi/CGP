using System.Security.Cryptography;

namespace CgbSteps.Api.Features.Auth.Helpers;

/// <summary>
/// Encrypts TOTP secrets with AES-256-GCM. The key is MFA_ENCRYPTION_KEY (32 bytes, base64);
/// in Development a temporary key is used when it is missing, so enrolments don't survive a restart.
/// </summary>
public sealed partial class MfaSecretProtector
{
    private const int NonceBytes = 12;
    private const int TagBytes = 16;
    private readonly byte[] key;

    private MfaSecretProtector(byte[] key) => this.key = key;

    public static MfaSecretProtector Load(IConfiguration configuration, IHostEnvironment environment, ILogger logger)
    {
        var configured = configuration["MFA_ENCRYPTION_KEY"];
        if (!string.IsNullOrWhiteSpace(configured))
        {
            var bytes = Convert.FromBase64String(configured);
            return bytes.Length == 32 ? new MfaSecretProtector(bytes) : throw new InvalidOperationException("MFA_ENCRYPTION_KEY must be 32 bytes in base64.");
        }

        if (!environment.IsDevelopment())
        {
            throw new InvalidOperationException("MFA_ENCRYPTION_KEY is required outside Development.");
        }

        LogTemporaryKey(logger);
        return new MfaSecretProtector(RandomNumberGenerator.GetBytes(32));
    }

    public string Protect(byte[] secret)
    {
        var output = new byte[NonceBytes + secret.Length + TagBytes];
        var nonce = output.AsSpan(0, NonceBytes);
        RandomNumberGenerator.Fill(nonce);
        using var aes = new AesGcm(key, TagBytes);
        aes.Encrypt(nonce, secret, output.AsSpan(NonceBytes, secret.Length), output.AsSpan(NonceBytes + secret.Length));
        return Convert.ToBase64String(output);
    }

    public byte[] Unprotect(string cipher)
    {
        var input = Convert.FromBase64String(cipher);
        var secret = new byte[input.Length - NonceBytes - TagBytes];
        using var aes = new AesGcm(key, TagBytes);
        aes.Decrypt(input.AsSpan(0, NonceBytes), input.AsSpan(NonceBytes, secret.Length), input.AsSpan(NonceBytes + secret.Length), secret);
        return secret;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "MFA_ENCRYPTION_KEY is not set; using a temporary key (Development only)")]
    private static partial void LogTemporaryKey(ILogger logger);
}
