using System.Security.Cryptography;
using System.Text;
using CgbSteps.Api.Features.Auth.Interfaces;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>
/// Have I Been Pwned range API with k-anonymity: only the first 5 hex characters of the SHA-1
/// leave the server, and padded responses hide how many matches there were.
/// </summary>
public sealed partial class PwnedPasswordsChecker(HttpClient http, ILogger<PwnedPasswordsChecker> logger) : IBreachedPasswordChecker
{
    public const string ClientName = "pwned-passwords";

    public async Task<bool> IsBreachedAsync(string password, CancellationToken cancellationToken)
    {
#pragma warning disable CA5350 // The range API is keyed by SHA-1; it is a lookup key here, not a password hash we store.
        var hash = Convert.ToHexString(SHA1.HashData(Encoding.UTF8.GetBytes(password)));
#pragma warning restore CA5350
        var (prefix, suffix) = (hash[..5], hash[5..]);
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, $"range/{prefix}");
            request.Headers.Add("Add-Padding", "true");
            using var response = await http.SendAsync(request, cancellationToken);
            response.EnsureSuccessStatusCode();
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            foreach (var line in body.Split('\n'))
            {
                var colon = line.IndexOf(':', StringComparison.Ordinal);
                if (colon == 35
                    && line.AsSpan(0, 35).Equals(suffix, StringComparison.OrdinalIgnoreCase)
                    && int.TryParse(line.AsSpan(36).Trim(), out var count)
                    && count > 0)
                {
                    return true;
                }
            }

            return false;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            LogUnavailable(logger, ex.GetType().Name);
            return false;
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Breached-password check unavailable ({Reason}); the password was allowed")]
    private static partial void LogUnavailable(ILogger logger, string reason);
}
