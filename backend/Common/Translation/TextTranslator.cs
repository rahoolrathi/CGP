using System.Net.Http.Json;
using System.Text.Json.Serialization;

namespace CgbSteps.Api.Common.Translation;

/// <summary>One piece of admin text in both app languages.</summary>
public sealed record BilingualText(string En, string Ar);

/// <summary>
/// Turns text an admin typed once (in English or Arabic) into both languages, so admin forms
/// ask for each field once. Never fails a save: if translation is off or down, both sides get
/// the text as typed.
/// </summary>
public interface ITextTranslator
{
    Task<IReadOnlyList<BilingualText>> ToBothAsync(IReadOnlyList<string> texts, CancellationToken cancellationToken);
}

/// <summary>Used when no translator key is set: the text is shown as typed in both languages.</summary>
public sealed class CopyTextTranslator : ITextTranslator
{
    public Task<IReadOnlyList<BilingualText>> ToBothAsync(IReadOnlyList<string> texts, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BilingualText>>(texts.Select(t => new BilingualText(t, t)).ToList());
}

/// <summary>Azure AI Translator settings: AZURE_TRANSLATOR_KEY, AZURE_TRANSLATOR_REGION, optional AZURE_TRANSLATOR_ENDPOINT.</summary>
public sealed record TranslatorSettings(string Key, string? Region, Uri Endpoint)
{
    public static TranslatorSettings? Load(IConfiguration configuration)
    {
        var key = configuration["AZURE_TRANSLATOR_KEY"];
        if (string.IsNullOrWhiteSpace(key))
        {
            return null;
        }

        var endpoint = configuration["AZURE_TRANSLATOR_ENDPOINT"];
        return new TranslatorSettings(
            key.Trim(),
            configuration["AZURE_TRANSLATOR_REGION"]?.Trim() is { Length: > 0 } region ? region : null,
            new Uri(string.IsNullOrWhiteSpace(endpoint) ? "https://api.cognitive.microsofttranslator.com/" : endpoint.Trim()));
    }
}

/// <summary>Azure AI Translator (REST v3). Arabic text is translated to English, anything else to Arabic.</summary>
public sealed partial class AzureTextTranslator(HttpClient http, TranslatorSettings settings, ILogger<AzureTextTranslator> logger) : ITextTranslator
{
    public async Task<IReadOnlyList<BilingualText>> ToBothAsync(IReadOnlyList<string> texts, CancellationToken cancellationToken)
    {
        var result = texts.Select(t => new BilingualText(t, t)).ToArray();
        try
        {
            foreach (var toArabic in new[] { true, false })
            {
                var indexes = Enumerable.Range(0, texts.Count)
                    .Where(i => texts[i].Length > 0 && IsArabic(texts[i]) != toArabic)
                    .ToList();
                if (indexes.Count == 0)
                {
                    continue;
                }

                var translated = await TranslateAsync(indexes.Select(i => texts[i]).ToList(), toArabic ? "ar" : "en", cancellationToken);
                for (var n = 0; n < indexes.Count && n < translated.Count; n++)
                {
                    var i = indexes[n];
                    result[i] = toArabic ? new BilingualText(texts[i], translated[n]) : new BilingualText(translated[n], texts[i]);
                }
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
        {
            LogFailed(logger, ex);
        }

        return result;
    }

    /// <summary>Counts Arabic letters against Latin ones, so a few English words in Arabic text still count as Arabic.</summary>
    public static bool IsArabic(string text)
    {
        var arabic = text.Count(c => c is >= '؀' and <= 'ۿ' or >= 'ݐ' and <= 'ݿ' or >= 'ﭐ' and <= '﻿');
        var latin = text.Count(char.IsAsciiLetter);
        return arabic > 0 && arabic >= latin;
    }

    private async Task<IReadOnlyList<string>> TranslateAsync(IReadOnlyList<string> texts, string to, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(settings.Endpoint, $"translate?api-version=3.0&from={(to == "ar" ? "en" : "ar")}&to={to}"))
        {
            Content = JsonContent.Create(texts.Select(t => new { Text = t })),
        };
        request.Headers.Add("Ocp-Apim-Subscription-Key", settings.Key);
        if (settings.Region is not null)
        {
            request.Headers.Add("Ocp-Apim-Subscription-Region", settings.Region);
        }

        using var response = await http.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<List<TranslateResult>>(cancellationToken) ?? [];
        return body.Select(r => r.Translations.FirstOrDefault()?.Text ?? string.Empty).ToList();
    }

    private sealed record TranslateResult([property: JsonPropertyName("translations")] List<Translation> Translations);

    private sealed record Translation([property: JsonPropertyName("text")] string Text);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Translation failed; the text was saved as typed in both languages")]
    private static partial void LogFailed(ILogger logger, Exception exception);
}
