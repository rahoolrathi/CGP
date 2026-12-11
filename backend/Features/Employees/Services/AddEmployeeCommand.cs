using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Departments.Entities;
using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Employees.Helpers;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Employees.Services;

/// <summary>
/// Puts one person on the roster from the command line, for when no admin can sign in yet:
/// dotnet run -- add-employee TEST001 name@cgb.gov.qa "Full Name" "Department"
/// The department is created if it doesn't exist. No account is made; they sign up in the app.
/// </summary>
public sealed partial class AddEmployeeCommand(AppDbContext db, TimeProvider clock, ILogger<AddEmployeeCommand> logger)
{
    public async Task<bool> RunAsync(string employeeId, string workEmail, string fullName, string departmentName, CancellationToken cancellationToken)
    {
        var id = EmployeeRules.NormalizeEmployeeId(employeeId);
        // "-" or empty: no roster email yet; they can't sign up until an admin adds one.
        var email = string.IsNullOrWhiteSpace(workEmail) || workEmail.Trim() == "-" ? null : EmployeeRules.NormalizeEmail(workEmail);
        var name = fullName.Trim();
        var departmentTitle = departmentName.Trim();
        if (!EmployeeRules.IsValidEmployeeId(id) || (email is not null && !EmployeeRules.IsValidEmail(email))
            || !EmployeeRules.IsValidFullName(name) || !EmployeeRules.IsValidDepartmentName(departmentTitle))
        {
            LogInvalid(logger);
            return false;
        }

        if (await db.Employees.AnyAsync(e => e.EmployeeId == id || (email != null && e.WorkEmail == email), cancellationToken))
        {
            LogExists(logger, id);
            return false;
        }

        var now = clock.GetUtcNow();
        var department = await db.Departments.FirstOrDefaultAsync(d => d.Name == departmentTitle, cancellationToken);
        if (department is null)
        {
            department = Department.Create(departmentTitle, now);
            db.Departments.Add(department);
        }

        db.Employees.Add(Employee.Create(id, name, email, department.Id, now));
        await db.SaveChangesAsync(cancellationToken);
        LogAdded(logger, id);
        return true;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Check the employee ID, email, name (2+ letters) and department")]
    private static partial void LogInvalid(ILogger logger);

    [LoggerMessage(Level = LogLevel.Error, Message = "{EmployeeId} or that email is already on the roster")]
    private static partial void LogExists(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Information, Message = "{EmployeeId} added to the roster")]
    private static partial void LogAdded(ILogger logger, string employeeId);
}
