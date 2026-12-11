using CgbSteps.Api.Features.Departments.Entities;

namespace CgbSteps.Api.Features.Employees.Entities;

public sealed class Employee
{
    private Employee()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>The company employee ID, stored in upper case (for example CGB1234).</summary>
    public string EmployeeId { get; private set; } = string.Empty;

    public string FullName { get; private set; } = string.Empty;

    /// <summary>
    /// Work email, stored in lower case. Null until an admin sets it; the employee can't
    /// sign up without it, because sign-up codes only go to this address.
    /// </summary>
    public string? WorkEmail { get; private set; }

    public Guid DepartmentId { get; private set; }

    public Department Department { get; private set; } = null!;

    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>Made an admin before signing up: their account is created as an admin.</summary>
    public bool AdminOnSignUp { get; private set; }

    public static Employee Create(
        string employeeId,
        string fullName,
        string? workEmail,
        Guid departmentId,
        DateTimeOffset now) => new()
    {
        EmployeeId = employeeId,
        FullName = fullName,
        WorkEmail = string.IsNullOrEmpty(workEmail) ? null : workEmail,
        DepartmentId = departmentId,
        CreatedAt = now,
    };

    /// <summary>Corrects the roster ID; everything else links by <see cref="Id"/>.</summary>
    public void ChangeEmployeeId(string employeeId) => EmployeeId = employeeId;

    public void ChangeDepartment(Guid departmentId) => DepartmentId = departmentId;

    /// <summary>Set by an admin. Sign-up and reset codes only go to this address.</summary>
    public void ChangeWorkEmail(string? workEmail) => WorkEmail = string.IsNullOrEmpty(workEmail) ? null : workEmail;

    public void SetAdminOnSignUp(bool admin) => AdminOnSignUp = admin;}
