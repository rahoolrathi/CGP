namespace CgbSteps.Api.Common.Helpers;

public static class RequestLanguage
{
    /// <summary>True when the first Accept-Language the client lists is Arabic.</summary>
    public static bool PrefersArabic(this HttpRequest request) =>
        request.GetTypedHeaders().AcceptLanguage
            .OrderByDescending(l => l.Quality ?? 1)
            .FirstOrDefault()?.Value.Value?.StartsWith("ar", StringComparison.OrdinalIgnoreCase) == true;
}
