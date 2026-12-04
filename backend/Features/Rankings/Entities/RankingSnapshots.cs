namespace CgbSteps.Api.Features.Rankings.Entities;

/// <summary>One person's place for a period ("today", "week" or "month"), written by the ranking job.</summary>
public sealed class PersonRanking
{
    public string Period { get; set; } = string.Empty;

    public Guid EmployeeId { get; set; }

    public Guid DepartmentId { get; set; }

    public int Steps { get; set; }

    public int Rank { get; set; }

    /// <summary>The place before the last change, for the up/down arrow.</summary>
    public int? PreviousRank { get; set; }

    public int DepartmentRank { get; set; }

    public int? PreviousDepartmentRank { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class DepartmentRanking
{
    public string Period { get; set; } = string.Empty;

    public Guid DepartmentId { get; set; }

    public int Rank { get; set; }

    public int? PreviousRank { get; set; }

    public int MemberCount { get; set; }

    public long TotalSteps { get; set; }

    public double AverageSteps { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}
