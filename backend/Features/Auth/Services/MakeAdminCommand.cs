using CgbSteps.Api.Features.Auth.Interfaces;
using CgbSteps.Api.Features.Employees.Helpers;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>Run with: dotnet run -- make-admin CGB1001. The employee must have signed up first.</summary>
public sealed partial class MakeAdminCommand(IAuthRepository auth, ILogger<MakeAdminCommand> logger)
{
    public async Task<bool> RunAsync(string employeeId, CancellationToken cancellationToken)
    {
        var id = EmployeeRules.NormalizeEmployeeId(employeeId);
        var account = await auth.FindAccountAsync(id, cancellationToken);
        if (account is null)
        {
            LogNoAccount(logger, id);
            return false;
        }

        account.MakeAdmin();
        await auth.SaveChangesAsync(cancellationToken);
        LogDone(logger, id);
        return true;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "{EmployeeId} has no account yet. Sign up first, then run make-admin again")]
    private static partial void LogNoAccount(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Information, Message = "{EmployeeId} is now an admin")]
    private static partial void LogDone(ILogger logger, string employeeId);
}
