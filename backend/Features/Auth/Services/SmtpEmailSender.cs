using System.Net;
using System.Net.Mail;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Interfaces;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>SMTP settings from SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM.</summary>
public sealed record SmtpSettings(string Host, int Port, string? Username, string? Password, string From)
{
    /// <summary>Null when SMTP_HOST is empty: codes are then only logged, in Development.</summary>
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

        if (string.IsNullOrEmpty(from))
        {
            throw new InvalidOperationException("Set SMTP_FROM (or SMTP_USERNAME) when SMTP_HOST is set.");
        }

        return new SmtpSettings(host, port, username, configuration["SMTP_PASSWORD"], from);
    }
}

/// <summary>Sends sign-up and reset codes by email over SMTP with TLS (e.g. Gmail with an app password).</summary>
public sealed partial class SmtpEmailSender(SmtpSettings settings, ILogger<SmtpEmailSender> logger) : IEmailSender
{
    public async Task SendCodeAsync(string employeeId, string email, CodePurpose purpose, string code, CancellationToken cancellationToken)
    {
        var minutes = (int)VerificationCode.CodeLifetime.TotalMinutes;
        var (subject, intro, introAr) = purpose == CodePurpose.Reset
            ? ("Your CGB Steps password reset code", "Use this code to reset your password:", "استخدم هذا الرمز لإعادة تعيين كلمة المرور:")
            : ("Your CGB Steps sign-up code", "Use this code to create your account:", "استخدم هذا الرمز لإنشاء حسابك:");

        using var message = new MailMessage(new MailAddress(settings.From, "CGB Steps"), new MailAddress(email))
        {
            Subject = subject,
            Body =
                $"{intro}\n\n    {code}\n\nIt expires in {minutes} minutes. If you didn't ask for it, ignore this email.\n\n" +
                $"{introAr}\n\n    {code}\n\nينتهي خلال {minutes} دقائق. إذا لم تطلبه، تجاهل هذه الرسالة.",
            BodyEncoding = System.Text.Encoding.UTF8,
            SubjectEncoding = System.Text.Encoding.UTF8,
        };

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
        catch (SmtpException ex)
        {
            // The caller always answers 202, so a failed send must not leak; the person can resend.
            LogFailed(logger, ex, employeeId);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Verification code emailed for {EmployeeId}")]
    private static partial void LogSent(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Error, Message = "Could not email the verification code for {EmployeeId}")]
    private static partial void LogFailed(ILogger logger, Exception exception, string employeeId);
}
