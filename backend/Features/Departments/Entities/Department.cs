using CgbSteps.Api.Features.Employees.Entities;

namespace CgbSteps.Api.Features.Departments.Entities;

public sealed class Department
{
    private Department()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public string Name { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>
    /// A test department: it and its people are left out of everything colleagues see
    /// (rankings, kudos, challenges, pickers). Admins, and the test people themselves, still see it.
    /// </summary>
    public bool IsHidden { get; private set; }

    public void SetHidden(bool hidden) => IsHidden = hidden;

    public ICollection<Employee> Employees { get; } = new List<Employee>();

    public static Department Create(string name, DateTimeOffset now) => new()
    {
        Name = name,
        CreatedAt = now,
    };
}
