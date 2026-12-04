namespace CgbSteps.Api.Features.Auth.Helpers;

/// <summary>Same rules as the mobile app (apps/mobile/src/features/auth/data/password.ts).</summary>
public static class PasswordRules
{
    public const int MinLength = 12;
    public const int MaxLength = 128;

    private static readonly HashSet<string> Common = new(StringComparer.OrdinalIgnoreCase)
    {
        "password1234", "qwerty123456", "123456789012", "cgbsteps2026",
        "welcome12345", "password12345", "qatar2026qatar",
    };

    public static bool IsAcceptable(string password) =>
        password.Length is >= MinLength and <= MaxLength && !Common.Contains(password);
}
