using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Employees.Helpers;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Employees.Services;

/// <summary>
/// Run with: dotnet run -- rename-employee-id TEST001 90000001. Changes only the roster ID:
/// everything else (account, admin role, steps, coins, kudos) is linked by an internal key and
/// stays. The person signs in with the new ID; their phone signs out on its next refresh only
/// if their session is otherwise invalid.
/// </summary>
public sealed partial class RenameEmployeeIdCommand(AppDbContext db, ILogger<RenameEmployeeIdCommand> logger)
{
    public async Task<bool> RunAsync(string from, string to, CancellationToken cancellationToken)
    {
        var oldId = EmployeeRules.NormalizeEmployeeId(from);
        var newId = EmployeeRules.NormalizeEmployeeId(to);
        if (!EmployeeRules.IsValidEmployeeId(newId))
        {
            LogInvalid(logger, newId);
            return false;
        }

        var employee = await db.Employees.FirstOrDefaultAsync(e => e.EmployeeId == oldId, cancellationToken);
        if (employee is null)
        {
            LogMissing(logger, oldId);
            return false;
        }

        if (await db.Employees.AnyAsync(e => e.EmployeeId == newId, cancellationToken))
        {
            LogTaken(logger, newId);
            return false;
        }

        employee.ChangeEmployeeId(newId);
        await db.SaveChangesAsync(cancellationToken);
        LogDone(logger, oldId, newId);
        return true;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "{EmployeeId} is not a valid Employee ID (letters, digits and hyphens, up to 20)")]
    private static partial void LogInvalid(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Error, Message = "{EmployeeId} is not on the roster")]
    private static partial void LogMissing(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Error, Message = "{EmployeeId} is already used by another employee")]
    private static partial void LogTaken(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Renamed {From} to {To}; account and data kept")]
    private static partial void LogDone(ILogger logger, string from, string to);
}
