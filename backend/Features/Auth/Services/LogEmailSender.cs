using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Interfaces;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>
/// Used when SMTP isn't set: writes the code to the log in Development, or anywhere when
/// LOG_CODES=true (testing only; anyone who can read the logs can then sign up as anyone).
/// </summary>
public sealed partial class LogEmailSender(IHostEnvironment environment, IConfiguration configuration, ILogger<LogEmailSender> logger) : IEmailSender
{
    public Task SendCodeAsync(string employeeId, string email, CodePurpose purpose, string code, bool arabic, CancellationToken cancellationToken)
    {
        if (environment.IsDevelopment() || string.Equals(configuration["LOG_CODES"], "true", StringComparison.OrdinalIgnoreCase))
        {
            LogCode(logger, employeeId, code);
        }
        else
        {
            LogNoSender(logger);
        }

        return Task.CompletedTask;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "verification code for {EmployeeId}: {Code}")]
    private static partial void LogCode(ILogger logger, string employeeId, string code);

    [LoggerMessage(Level = LogLevel.Warning, Message = "No email sender is configured, so a verification code was not sent")]
    private static partial void LogNoSender(ILogger logger);
}
