using System.Globalization;
using System.Text;

namespace CgbSteps.Api.Common.Helpers;

public static class TextHelper
{
    /// <summary>Normalises and trims user text; drops control and format characters except new lines and emoji joiners.</summary>
    public static string Clean(string value)
    {
        var builder = new StringBuilder(value.Length);
        foreach (var c in value.Normalize(NormalizationForm.FormC))
        {
            var category = char.GetUnicodeCategory(c);
            if (c == '\n' || c == '‍' || (category != UnicodeCategory.Control && category != UnicodeCategory.Format))
            {
                builder.Append(c);
            }
        }

        return builder.ToString().Trim();
    }
}
