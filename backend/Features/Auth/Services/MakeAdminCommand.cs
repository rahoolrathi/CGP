using CgbSteps.Api.Features.Auth.Interfaces;
using CgbSteps.Api.Features.Employees.Helpers;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>Run with: dotnet run -- make-admin CGB1001. Someone who hasn't signed up yet becomes admin when they do.</summary>
public sealed partial class MakeAdminCommand(IAuthRepository auth, ILogger<MakeAdminCommand> logger)
{
    public async Task<bool> RunAsync(string employeeId, CancellationToken cancellationToken)
    {
        var id = EmployeeRules.NormalizeEmployeeId(employeeId);
        var account = await auth.FindAccountAsync(id, cancellationToken);
        if (account is null)
        {
            var employee = await auth.FindEmployeeAsync(id, cancellationToken);
            if (employee is null)
            {
                LogNoEmployee(logger, id);
                return false;
            }

            employee.SetAdminOnSignUp(true);
            await auth.SaveChangesAsync(cancellationToken);
            LogOnSignUp(logger, id);
            return true;
        }

        account.MakeAdmin();
        await auth.SaveChangesAsync(cancellationToken);
        LogDone(logger, id);
        return true;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "{EmployeeId} is not on the roster")]
    private static partial void LogNoEmployee(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Information, Message = "{EmployeeId} has no account yet and will be an admin once they sign up")]
    private static partial void LogOnSignUp(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Information, Message = "{EmployeeId} is now an admin")]
    private static partial void LogDone(ILogger logger, string employeeId);
}
