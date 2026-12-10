using System.Net.Http.Json;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Interfaces;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>Brevo settings from BREVO_API_KEY and EMAIL_FROM (a sender verified in Brevo).</summary>
public sealed record BrevoSettings(string ApiKey, string From)
{
    /// <summary>Null when BREVO_API_KEY is empty or EMAIL_FROM isn't an email address.</summary>
    public static BrevoSettings? Load(IConfiguration configuration)
    {
        var key = configuration["BREVO_API_KEY"]?.Trim();
        var from = (configuration["EMAIL_FROM"] ?? configuration["SMTP_FROM"])?.Trim();
        if (string.IsNullOrEmpty(key) || string.IsNullOrEmpty(from) || !from.Contains('@', StringComparison.Ordinal))
        {
            return null;
        }

        return new BrevoSettings(key, from);
    }
}

/// <summary>
/// Sends code emails over Brevo's HTTPS API. Railway blocks outbound SMTP on most plans, and
/// HTTPS on port 443 always works.
/// </summary>
public sealed partial class BrevoEmailSender(HttpClient http, BrevoSettings settings, ILogger<BrevoEmailSender> logger) : IEmailSender
{
    public async Task SendCodeAsync(string employeeId, string email, CodePurpose purpose, string code, bool arabic, CancellationToken cancellationToken)
    {
        var (subject, text, html) = SmtpEmailSender.Compose(purpose, code, arabic);
        using var request = new HttpRequestMessage(HttpMethod.Post, "v3/smtp/email")
        {
            Content = JsonContent.Create(new
            {
                sender = new { name = "CGB Steps", email = settings.From },
                to = new[] { new { email } },
                subject,
                textContent = text,
                htmlContent = html,
            }),
        };
        request.Headers.Add("api-key", settings.ApiKey);

        try
        {
            using var response = await http.SendAsync(request, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                LogSent(logger, employeeId);
            }
            else
            {
                // Brevo's reason (e.g. unverified sender) helps fix setup; it never contains the code.
                var reason = await response.Content.ReadAsStringAsync(cancellationToken);
                LogRefused(logger, employeeId, (int)response.StatusCode, reason.Length > 300 ? reason[..300] : reason);
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            // The caller always answers 202, so a failed send must not leak; the person can resend.
            LogFailed(logger, ex, employeeId);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Verification code emailed for {EmployeeId}")]
    private static partial void LogSent(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Error, Message = "Could not email the verification code for {EmployeeId}: Brevo answered {Status} {Reason}")]
    private static partial void LogRefused(ILogger logger, string employeeId, int status, string reason);

    [LoggerMessage(Level = LogLevel.Error, Message = "Could not email the verification code for {EmployeeId}")]
    private static partial void LogFailed(ILogger logger, Exception exception, string employeeId);
}
