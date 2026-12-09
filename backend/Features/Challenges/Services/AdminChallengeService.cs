using CgbSteps.Api.Common.Translation;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Challenges.Dtos;
using CgbSteps.Api.Features.Challenges.Entities;
using CgbSteps.Api.Features.Notifications.Entities;
using CgbSteps.Api.Features.Notifications.Services;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Challenges.Services;

public sealed class AdminChallengeService(AppDbContext db, NotificationService notifications, IRealtime realtime, ITextTranslator translator, TimeProvider clock)
{
    public const string InvalidChallenge = "invalidChallenge";
    public const string AlreadyStarted = "alreadyStarted";
    public const string HasParticipants = "hasParticipants";
    private const int MaxDays = 92;

    private static readonly HashSet<string> RuleKeys =
        ["averagePerPerson", "lateJoinCounts", "healthConnectOnly", "stepsPerKm", "postcardAtStops", "weekendTarget", "noRanking"];

    public async Task<IReadOnlyList<AdminChallengeResponse>> ListAsync(CancellationToken cancellationToken)
    {
        var challenges = await db.Set<Challenge>().AsNoTracking().OrderByDescending(c => c.StartsOn).Take(200).ToListAsync(cancellationToken);
        var ids = challenges.Select(c => c.Id).ToList();
        var counts = await db.Set<ChallengeParticipant>().Where(p => ids.Contains(p.ChallengeId))
            .GroupBy(p => p.ChallengeId).Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);
        var today = Today();
        return [.. challenges.Select(c => ToResponse(c, counts.GetValueOrDefault(c.Id), today))];
    }

    public async Task<AdminChallengeResponse> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await ResponseAsync(await FindAsync(id, cancellationToken), cancellationToken);

    public async Task<AdminChallengeResponse> CreateAsync(ChallengeRequest request, CancellationToken cancellationToken)
    {
        var today = Today();
        if (request.StartsOn < today)
        {
            throw AppException.BadRequest(InvalidChallenge);
        }

        var challenge = Challenge.Create(request.Kind, clock.GetUtcNow());
        Apply(challenge, request, await TitleAsync(request, cancellationToken));
        db.Add(challenge);
        await db.SaveChangesAsync(cancellationToken);

        var everyone = await db.Accounts.Select(a => a.EmployeeId).ToListAsync(cancellationToken);
        await notifications.NotifyAsync(everyone, NotificationType.ChallengeNew, ChallengeRefresher.TitleParams(challenge), new NotificationExtras(TargetId: challenge.Id.ToString()), cancellationToken);
        await PushAsync(challenge.Id, cancellationToken);
        return ToResponse(challenge, 0, today);
    }

    /// <summary>The kind never changes; once started, the start day and entry coins are fixed too.</summary>
    public async Task<AdminChallengeResponse> UpdateAsync(Guid id, ChallengeRequest request, CancellationToken cancellationToken)
    {
        var challenge = await FindAsync(id, cancellationToken);
        var today = Today();
        if (challenge.IsOver(today))
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.Closed);
        }

        if (request.Kind != challenge.Kind)
        {
            throw AppException.BadRequest(InvalidChallenge);
        }

        if (challenge.StartsOn <= today && (request.StartsOn != challenge.StartsOn || request.EntryCoins != challenge.EntryCoins))
        {
            throw AppException.Conflict(AlreadyStarted);
        }

        if (request.EndsOn < today)
        {
            throw AppException.BadRequest(InvalidChallenge);
        }

        Apply(challenge, request, await TitleAsync(request, cancellationToken));
        await db.SaveChangesAsync(cancellationToken);
        await PushAsync(id, cancellationToken);
        return await ResponseAsync(challenge, cancellationToken);
    }

    /// <summary>Ends it today; the job fixes places and pays rewards on its next run.</summary>
    public async Task<AdminChallengeResponse> EndAsync(Guid id, CancellationToken cancellationToken)
    {
        var challenge = await FindAsync(id, cancellationToken);
        if (challenge.IsOver(Today()))
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.Closed);
        }

        challenge.EndNow(Today(), clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
        await PushAsync(id, cancellationToken);
        return await ResponseAsync(challenge, cancellationToken);
    }

    /// <summary>Only while nobody has joined, so no coins are ever stranded.</summary>
    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var challenge = await FindAsync(id, cancellationToken);
        if (await db.Set<ChallengeParticipant>().AnyAsync(p => p.ChallengeId == id, cancellationToken))
        {
            throw AppException.Conflict(HasParticipants);
        }

        db.Remove(challenge);
        await db.SaveChangesAsync(cancellationToken);
        await PushAsync(id, cancellationToken);
    }

    /// <summary>The title is typed once; the other language is filled in, cut to the column size.</summary>
    private async Task<BilingualText> TitleAsync(ChallengeRequest request, CancellationToken cancellationToken)
    {
        var title = (await translator.ToBothAsync([request.Title.Trim()], cancellationToken))[0];
        return new BilingualText(Fit(title.En), Fit(title.Ar));

        static string Fit(string text) => text.Length <= 80 ? text : text[..80].TrimEnd();
    }

    private static void Apply(Challenge challenge, ChallengeRequest r, BilingualText title)
    {
        var route = r.Route?.ToList() ?? [];
        var rewards = r.Rewards?.ToList() ?? [];
        var rules = r.Rules?.Distinct().ToList() ?? [];
        var valid =
            r.EndsOn >= r.StartsOn && r.EndsOn.DayNumber - r.StartsOn.DayNumber < MaxDays
            && (r.Kind != ChallengeKind.PersonalGoal || r.TargetSteps is not null)
            && (r.Kind != ChallengeKind.TeamGoal || r.TargetKm is not null)
            && (r.Kind == ChallengeKind.TeamGoal || route.Count == 0)
            && route.All(s => s.Name.Length is > 0 and <= 80 && s.Km >= 0)
            && route.Zip(route.Skip(1)).All(pair => pair.First.Km < pair.Second.Km)
            && rewards.All(w => w.Place is null or (>= 1 and <= 3) && w.Coins is >= 0 and <= 10_000)
            && rewards.GroupBy(w => w.Place).All(g => g.Count() == 1)
            && (r.Kind != ChallengeKind.PersonalGoal || rewards.All(w => w.Place is null))
            && rules.All(RuleKeys.Contains);
        if (!valid)
        {
            throw AppException.BadRequest(InvalidChallenge);
        }

        challenge.Update(
            title.En, title.Ar, r.StartsOn, r.EndsOn, r.Theme, r.Icon, string.IsNullOrWhiteSpace(r.EmblemText) ? null : r.EmblemText.Trim(),
            r.Kind == ChallengeKind.PersonalGoal ? r.TargetSteps : null,
            r.Kind == ChallengeKind.TeamGoal ? r.TargetKm : null,
            route, rewards, rules, string.IsNullOrWhiteSpace(r.Unlock) ? null : r.Unlock.Trim(), r.EntryCoins);
    }

    private async Task<AdminChallengeResponse> ResponseAsync(Challenge challenge, CancellationToken cancellationToken) =>
        ToResponse(challenge, await db.Set<ChallengeParticipant>().CountAsync(p => p.ChallengeId == challenge.Id, cancellationToken), Today());

    private static AdminChallengeResponse ToResponse(Challenge c, int participants, DateOnly today) => new(
        c.Id.ToString(), c.Kind, c.TitleEn, c.TitleAr, c.StartsOn, c.EndsOn, c.Status(today), c.Theme, c.Icon, c.EmblemText,
        c.TargetSteps, c.TargetKm, c.Route, c.Rewards, c.Rules, c.Unlock, c.EntryCoins, participants, c.SettledAt is not null);

    private Task PushAsync(Guid id, CancellationToken cancellationToken) =>
        realtime.SendToAllAsync(ChallengeRefresher.UpdatedEvent, new { id = id.ToString() }, cancellationToken);

    private async Task<Challenge> FindAsync(Guid id, CancellationToken cancellationToken) =>
        await db.Set<Challenge>().FirstOrDefaultAsync(c => c.Id == id, cancellationToken)
        ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);

    private DateOnly Today() => QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
}
