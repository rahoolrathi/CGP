using System.Security.Cryptography;
using Microsoft.IdentityModel.Tokens;
using Serilog;

namespace CgbSteps.Api.Features.Auth.Helpers;

/// <summary>
/// The ES256 key for access tokens, from JWT_SIGNING_KEY: an EC P-256 private key in PEM (real or escaped
/// line breaks, optionally quoted), or the whole PEM base64-encoded on one line for hosts that only take
/// single-line variables.
/// </summary>
public sealed class JwtSigningKey
{
    public const string ConfigKey = "JWT_SIGNING_KEY";

    private JwtSigningKey(ECDsa ecdsa)
    {
        Key = new ECDsaSecurityKey(ecdsa);
        Key.KeyId = Base64UrlEncoder.Encode(Key.ComputeJwkThumbprint());
        Credentials = new SigningCredentials(Key, SecurityAlgorithms.EcdsaSha256);
    }

    public ECDsaSecurityKey Key { get; }

    public SigningCredentials Credentials { get; }

    public static JwtSigningKey Load(IConfiguration configuration, IHostEnvironment environment)
    {
        var pem = ReadPem(configuration[ConfigKey]);
        var ecdsa = ECDsa.Create();

        if (!string.IsNullOrWhiteSpace(pem))
        {
            ecdsa.ImportFromPem(pem);
        }
        else if (environment.IsDevelopment())
        {
            ecdsa.GenerateKey(ECCurve.NamedCurves.nistP256);
            Log.Warning("{Key} is not set; using a temporary key. Tokens stop working when the API restarts", ConfigKey);
        }
        else
        {
            ecdsa.Dispose();
            throw new InvalidOperationException($"{ConfigKey} is not set. Add it to backend/.env (see backend/.env.example).");
        }

        return new JwtSigningKey(ecdsa);
    }

    private static string? ReadPem(string? value)
    {
        var text = value?.Trim().Trim('"', '\'').Trim();
        if (string.IsNullOrEmpty(text))
        {
            return null;
        }

        if (!text.Contains("-----BEGIN", StringComparison.Ordinal))
        {
            try
            {
                text = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(text));
            }
            catch (FormatException)
            {
                throw new InvalidOperationException($"{ConfigKey} is neither a PEM key nor base64 of one.");
            }
        }

        return text.Replace("\\n", "\n", StringComparison.Ordinal);
    }
}
