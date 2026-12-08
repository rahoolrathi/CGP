using CgbSteps.Api.Features.Employees.Entities;

namespace CgbSteps.Api.Features.Auth.Entities;

public sealed class Account
{
    public const int MaxFailedSignIns = 5;
    public static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);

    private Account()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public Guid EmployeeId { get; private set; }

    public Employee Employee { get; private set; } = null!;

    public string PasswordHash { get; private set; } = string.Empty;

    public AccountRole Role { get; private set; } = AccountRole.Employee;

    public int FailedSignIns { get; private set; }

    public DateTimeOffset? LockedUntil { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset PasswordChangedAt { get; private set; }

    public static Account Create(Guid employeeId, string passwordHash, DateTimeOffset now) => new()
    {
        EmployeeId = employeeId,
        PasswordHash = passwordHash,
        CreatedAt = now,
        PasswordChangedAt = now,
    };

    public bool IsLocked(DateTimeOffset now) => LockedUntil > now;

    public void RecordFailedSignIn(DateTimeOffset now)
    {
        FailedSignIns++;
        if (FailedSignIns >= MaxFailedSignIns)
        {
            FailedSignIns = 0;
            LockedUntil = now + LockoutDuration;
        }
    }

    public void RecordSignIn()
    {
        FailedSignIns = 0;
        LockedUntil = null;
    }

    public void ChangePassword(string passwordHash, DateTimeOffset now)
    {
        PasswordHash = passwordHash;
        PasswordChangedAt = now;
        RecordSignIn();
    }

    public void MakeAdmin() => Role = AccountRole.Admin;

    public void RemoveAdmin() => Role = AccountRole.Employee;
}
