using System.Text.RegularExpressions;

namespace CgbSteps.Api.Features.Kudos.Helpers;

/// <summary>
/// Abuse filter for kudos and comments: whole-word matches only (so "class" never trips on a
/// short word inside it), English and Arabic. The built-in list is a baseline; admins extend it
/// with Kudos:BlockedWords. Also strips anything that looks like an HTML tag, so stored text is
/// plain even though the app already renders it as text.
/// </summary>
public sealed partial class KudosTextFilter
{
    private static readonly string[] Defaults =
    [
        "fuck", "fucking", "fucker", "motherfucker", "shit", "bullshit", "bitch", "bastard",
        "asshole", "dick", "dickhead", "cunt", "pussy", "slut", "whore", "wanker", "twat",
        "prick", "retard", "retarded", "faggot", "fag", "nigger", "nigga",
        "kill yourself", "kys",
        "كلب", "حمار", "غبي", "حقير", "تافه", "وسخ", "قذر", "منيك", "شرموطة", "شرموط",
        "عاهرة", "قحبة", "خول", "زبالة", "لعنة", "ملعون", "يلعن", "كس", "طيز", "زب",
    ];

    private readonly Regex blocked;

    public KudosTextFilter(IConfiguration configuration)
    {
        var words = Defaults
            .Concat(configuration.GetSection("Kudos:BlockedWords").Get<string[]>() ?? [])
            .Select(w => w.Trim())
            .Where(w => w.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Select(Regex.Escape);
        // Letters on either side mean it is part of a longer word, which is allowed.
        blocked = new Regex(
            $@"(?<![\p{{L}}\p{{N}}])(?:{string.Join('|', words)})(?![\p{{L}}\p{{N}}])",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant,
            TimeSpan.FromMilliseconds(200));
    }

    public bool IsBlocked(string text) => blocked.IsMatch(text);

    public static string StripTags(string text) => TagRegex().Replace(text, string.Empty).Trim();

    [GeneratedRegex(@"</?[A-Za-z][^<>]*>", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 200)]
    private static partial Regex TagRegex();
}
