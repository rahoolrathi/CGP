namespace CgbSteps.Api.Features.Kudos.Helpers;

public static class KudosText
{
    /// <summary>Accepts one emoji (with skin tones or joiners), never letters, digits or markup.</summary>
    public static bool IsEmoji(string value) =>
        value.Length is > 0 and <= 16
        && value.All(c => c > 0x7F && !char.IsWhiteSpace(c) && !char.IsLetterOrDigit(c));
}
