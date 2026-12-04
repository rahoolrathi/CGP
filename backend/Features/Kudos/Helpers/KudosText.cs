using System.Globalization;
using System.Text;

namespace CgbSteps.Api.Features.Kudos.Helpers;

public static class KudosText
{
    /// <summary>Normalises and trims; drops control and format characters except new lines and emoji joiners.</summary>
    public static string Clean(string value)
    {
        var builder = new StringBuilder(value.Length);
        foreach (var c in value.Normalize(NormalizationForm.FormC))
        {
            var category = char.GetUnicodeCategory(c);
            var keep = c == '\n'
                || c == '‍'
                || (category != UnicodeCategory.Control && category != UnicodeCategory.Format);
            if (keep)
            {
                builder.Append(c);
            }
        }

        return builder.ToString().Trim();
    }

    /// <summary>Accepts one emoji (with skin tones or joiners), never letters, digits or markup.</summary>
    public static bool IsEmoji(string value) =>
        value.Length is > 0 and <= 16
        && value.All(c => c > 0x7F && !char.IsWhiteSpace(c) && !char.IsLetterOrDigit(c));
}
