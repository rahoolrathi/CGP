namespace CgbSteps.Api.Features.Challenges.Entities;

public sealed class ChallengeParticipant
{
    private ChallengeParticipant()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public Guid ChallengeId { get; private set; }

    public Guid EmployeeId { get; private set; }

    /// <summary>The department at the time of joining; a race counts for it.</summary>
    public Guid DepartmentId { get; private set; }

    public DateTimeOffset JoinedAt { get; private set; }

    /// <summary>Steps in the challenge so far, updated by the job.</summary>
    public int Steps { get; private set; }

    public int? Place { get; private set; }

    public bool Reached { get; private set; }

    public int? CoinsEarned { get; private set; }

    public static ChallengeParticipant Create(Guid challengeId, Guid employeeId, Guid departmentId, DateTimeOffset now) => new()
    {
        ChallengeId = challengeId,
        EmployeeId = employeeId,
        DepartmentId = departmentId,
        JoinedAt = now,
    };

    public void SetSteps(int steps) => Steps = steps;

    public void Settle(int? place, bool reached, int coins)
    {
        Place = place;
        Reached = reached;
        CoinsEarned = coins;
    }
}

public sealed class ChallengeReminder
{
    public Guid ChallengeId { get; set; }

    public Guid EmployeeId { get; set; }
}

/// <summary>A department's place in a race or team goal, written by the job.</summary>
public sealed class ChallengeStanding
{
    public Guid ChallengeId { get; set; }

    public Guid DepartmentId { get; set; }

    public int Rank { get; set; }

    /// <summary>Average steps per participant (race) or kilometres (team goal).</summary>
    public double Value { get; set; }

    public int Joined { get; set; }
}
