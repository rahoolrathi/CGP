using System.Net;
using System.Net.Mail;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Interfaces;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>SMTP settings from SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM.</summary>
public sealed record SmtpSettings(string Host, int Port, string? Username, string? Password, string From)
{
    /// <summary>Null when SMTP_HOST is empty or SMTP_FROM/SMTP_USERNAME isn't an email address.</summary>
    public static SmtpSettings? Load(IConfiguration configuration)
    {
        var host = configuration["SMTP_HOST"]?.Trim();
        if (string.IsNullOrEmpty(host))
        {
            return null;
        }

        var port = int.TryParse(configuration["SMTP_PORT"], out var p) && p is > 0 and < 65_536 ? p : 587;
        var username = configuration["SMTP_USERNAME"]?.Trim();
        var from = configuration["SMTP_FROM"]?.Trim();
        if (string.IsNullOrEmpty(from))
        {
            from = username;
        }

        // A missing or placeholder address means SMTP isn't really set up: fall back to logging.
        if (string.IsNullOrEmpty(from) || !MailAddress.TryCreate(from, out _))
        {
            return null;
        }

        return new SmtpSettings(host, port, username, configuration["SMTP_PASSWORD"], from);
    }
}

/// <summary>Sends sign-up and reset codes by email over SMTP with TLS (e.g. Gmail with an app password).</summary>
public sealed partial class SmtpEmailSender(SmtpSettings settings, ILogger<SmtpEmailSender> logger) : IEmailSender
{
    /// <summary>Subject, plain text and HTML for a code email; shared with the Brevo sender.</summary>
    internal static (string Subject, string Text, string Html) Compose(CodePurpose purpose, string code, bool arabic)
    {
        var minutes = (int)VerificationCode.CodeLifetime.TotalMinutes;
        var reset = purpose == CodePurpose.Reset;
        string subject, intro, footer;
        if (arabic)
        {
            subject = reset ? "رمز إعادة تعيين كلمة المرور في CGB Steps" : "رمز التسجيل في CGB Steps";
            intro = reset ? "استخدم هذا الرمز لإعادة تعيين كلمة المرور:" : "استخدم هذا الرمز لإنشاء حسابك:";
            footer = $"صالح لمدة {minutes} دقائق. إذا لم تطلب هذا الرمز، يمكنك تجاهل هذه الرسالة.";
        }
        else
        {
            subject = reset ? "Your CGB Steps password reset code" : "Your CGB Steps sign-up code";
            intro = reset ? "Use this code to reset your password:" : "Use this code to create your account:";
            footer = $"It expires in {minutes} minutes. If you didn't request it, you can ignore this email.";
        }

        return (subject, $"{intro}\n\n{code}\n\n{footer}", Html(arabic, intro, code, footer));
    }

    public async Task SendCodeAsync(string employeeId, string email, CodePurpose purpose, string code, bool arabic, CancellationToken cancellationToken)
    {
        var (subject, body, html) = Compose(purpose, code, arabic);

        using var message = new MailMessage(new MailAddress(settings.From, "CGB Steps"), new MailAddress(email))
        {
            Subject = subject,
            Body = body,
            BodyEncoding = System.Text.Encoding.UTF8,
            SubjectEncoding = System.Text.Encoding.UTF8,
        };
        message.AlternateViews.Add(AlternateView.CreateAlternateViewFromString(
            html, System.Text.Encoding.UTF8, "text/html"));

        using var client = new SmtpClient(settings.Host, settings.Port)
        {
            EnableSsl = true,
            DeliveryMethod = SmtpDeliveryMethod.Network,
            Timeout = 15_000,
        };
        if (!string.IsNullOrEmpty(settings.Username))
        {
            client.Credentials = new NetworkCredential(settings.Username, settings.Password);
        }

        try
        {
            await client.SendMailAsync(message, cancellationToken);
            LogSent(logger, employeeId);
        }
        catch (Exception ex) when (ex is SmtpException or FormatException or InvalidOperationException or IOException)
        {
            // The caller always answers 202, so a failed send must not leak; the person can resend.
            LogFailed(logger, ex, employeeId);
        }
    }

    /// <summary>A short branded email: title strip, the code large and spaced, one line of help.</summary>
    private static string Html(bool arabic, string intro, string code, string footer)
    {
        var dir = arabic ? "rtl" : "ltr";
        var lang = arabic ? "ar" : "en";
        static string e(string value) => WebUtility.HtmlEncode(value);
        return $"""
            <!DOCTYPE html>
            <html lang="{lang}" dir="{dir}">
            <body style="margin:0;padding:24px;background:#F6F1F2;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;">
                <tr><td style="background:#8A1538;padding:20px 28px;color:#FFFFFF;font-size:18px;font-weight:700;">CGB Steps</td></tr>
                <tr><td style="padding:28px;color:#1F1A1B;font-size:15px;line-height:22px;" dir="{dir}">
                  <p style="margin:0 0 20px;">{e(intro)}</p>
                  <p dir="ltr" style="margin:0 0 20px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#8A1538;">{e(code)}</p>
                  <p style="margin:0;color:#6B6466;font-size:13px;">{e(footer)}</p>
                </td></tr>
              </table>
            </body>
            </html>
            """;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Verification code emailed for {EmployeeId}")]
    private static partial void LogSent(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Error, Message = "Could not email the verification code for {EmployeeId}")]
    private static partial void LogFailed(ILogger logger, Exception exception, string employeeId);
}
