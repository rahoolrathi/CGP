namespace CgbSteps.Api.Features.Challenges.Entities;

public enum ChallengeKind
{
    DepartmentRace,
    TeamGoal,
    PersonalGoal,
}

public sealed record RouteStop(string Name, double Km);

/// <summary>Place 1–3 pays everyone in that place; a null place pays everyone who reaches the goal.</summary>
public sealed record CoinReward(int? Place, int Coins);

public sealed class Challenge
{
    private Challenge()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public ChallengeKind Kind { get; private set; }

    public string TitleEn { get; private set; } = string.Empty;

    public string TitleAr { get; private set; } = string.Empty;

    /// <summary>Qatar days, inclusive.</summary>
    public DateOnly StartsOn { get; private set; }

    public DateOnly EndsOn { get; private set; }

    public string Theme { get; private set; } = "maroon";

    public string Icon { get; private set; } = "flag";

    public string? EmblemText { get; private set; }

    public int? TargetSteps { get; private set; }

    public double? TargetKm { get; private set; }

    public List<RouteStop> Route { get; private set; } = [];

    public List<CoinReward> Rewards { get; private set; } = [];

    public List<string> Rules { get; private set; } = [];

    public string? Unlock { get; private set; }

    public int EntryCoins { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset? StartNotifiedAt { get; private set; }

    /// <summary>Set when an admin ends it early.</summary>
    public DateTimeOffset? EndedAt { get; private set; }

    /// <summary>Set when the final places are fixed and rewards are paid.</summary>
    public DateTimeOffset? SettledAt { get; private set; }

    public DateTimeOffset? StandingsUpdatedAt { get; private set; }

    public static Challenge Create(ChallengeKind kind, DateTimeOffset now) => new() { Kind = kind, CreatedAt = now };

    public void Update(
        string titleEn, string titleAr, DateOnly startsOn, DateOnly endsOn, string theme, string icon, string? emblemText,
        int? targetSteps, double? targetKm, List<RouteStop> route, List<CoinReward> rewards, List<string> rules, string? unlock, int entryCoins)
    {
        TitleEn = titleEn;
        TitleAr = titleAr;
        StartsOn = startsOn;
        EndsOn = endsOn;
        Theme = theme;
        Icon = icon;
        EmblemText = emblemText;
        TargetSteps = targetSteps;
        TargetKm = targetKm;
        Route = route;
        Rewards = rewards;
        Rules = rules;
        Unlock = unlock;
        EntryCoins = entryCoins;
    }

    public string Status(DateOnly today) =>
        IsOver(today) ? "finished" : today < StartsOn ? "upcoming" : "active";

    public bool IsOver(DateOnly today) => SettledAt is not null || EndedAt is not null || today > EndsOn;

    /// <summary>Last day whose steps count.</summary>
    public DateOnly LastCountedDay(DateOnly today) => EndsOn < today ? EndsOn : today;

    /// <summary>Ends the challenge now; the job settles it on its next run.</summary>
    public void EndNow(DateOnly today, DateTimeOffset now)
    {
        EndedAt = now;
        EndsOn = today < StartsOn ? StartsOn : today;
    }

    public void MarkStartNotified(DateTimeOffset now) => StartNotifiedAt = now;

    public void MarkStandingsUpdated(DateTimeOffset now) => StandingsUpdatedAt = now;

    public void MarkSettled(DateTimeOffset now) => SettledAt = now;
}
