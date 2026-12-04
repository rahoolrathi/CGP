using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Activity.Entities;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Challenges.Entities;
using CgbSteps.Api.Features.Kudos.Entities;
using CgbSteps.Api.Features.Profile.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Common.Data;

/// <summary>
/// Development only: gives most roster employees an account (password from SEED_DEMO_PASSWORD),
/// 30 days of steps, a few challenges and kudos, so every screen has something to show.
/// Runs after the roster seed and only once (skipped when demo challenges exist).
/// </summary>
public sealed partial class DevDemoSeeder(AppDbContext db, IConfiguration configuration, TimeProvider clock, ILogger<DevDemoSeeder> logger)
{
    private const string Source = "com.google.android.apps.fitness";
    private const int Days = 30;
    private const string RaceTitle = "National Day race";

    private static readonly string[] Messages =
    [
        "Thanks for covering the morning shift so I could walk with the team!",
        "Great job leading the lunchtime walk today.",
        "You stayed late to help us close the quarter. Shukran!",
        "Brilliant presentation, and you still hit 10k steps.",
        "Thanks for always checking in on new joiners.",
    ];

    private static readonly string[] Emojis = ["👏", "❤️", "🎉", "🇶🇦", "🔥", "💪"];

    public async Task SeedAsync(CancellationToken cancellationToken)
    {
        if (await db.Set<Challenge>().AnyAsync(c => c.TitleEn == RaceTitle, cancellationToken))
        {
            LogSkipped(logger);
            return;
        }

        var password = configuration["SEED_DEMO_PASSWORD"];
        if (string.IsNullOrWhiteSpace(password) || !PasswordRules.IsAcceptable(password))
        {
            LogNoPassword(logger);
            return;
        }

        var random = new Random(2026);
        var now = clock.GetUtcNow();
        var today = QatarTimeHelper.ToQatarDate(now);
        var employees = await db.Employees.AsNoTracking().OrderBy(e => e.EmployeeId).Select(e => new { e.Id, e.DepartmentId }).ToListAsync(cancellationToken);
        var withAccount = (await db.Accounts.Select(a => a.EmployeeId).ToListAsync(cancellationToken)).ToHashSet();

        var hash = PasswordHasher.Hash(password);
        var demo = employees.Take(employees.Count * 2 / 3).ToList();
        foreach (var e in demo.Where(e => !withAccount.Contains(e.Id)))
        {
            db.Add(Account.Create(e.Id, hash, now));
        }

        var profiles = await db.Set<EmployeeProfile>().Select(p => p.EmployeeId).ToListAsync(cancellationToken);
        foreach (var (e, i) in demo.Select((e, i) => (e, i)).Where(x => !profiles.Contains(x.e.Id)))
        {
            var profile = EmployeeProfile.Create(e.Id);
            profile.UpdateSettings(8_000 + (i % 5 * 1_000), i % 9 == 4, now);
            db.Add(profile);
        }

        var ids = demo.Select(e => e.Id).ToList();
        var existingDays = (await db.DailyActivities.Where(a => ids.Contains(a.EmployeeId)).Select(a => new { a.EmployeeId, a.Date }).ToListAsync(cancellationToken))
            .Select(a => (a.EmployeeId, a.Date)).ToHashSet();
        foreach (var e in demo)
        {
            var habit = random.Next(5_000, 12_000);
            for (var d = Days; d >= 1; d--)
            {
                var date = today.AddDays(-d);
                if (existingDays.Contains((e.Id, date)))
                {
                    continue;
                }

                var steps = Math.Max(800, habit + random.Next(-4_000, 6_000));
                var day = DailyActivity.Create(e.Id, date);
                day.Update(steps, steps * 0.75, steps / 110, steps * 0.04, Source, false, now);
                db.Add(day);
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        await SeedChallengesAsync(demo.Select(e => (e.Id, e.DepartmentId)).ToList(), today, now, random, cancellationToken);
        await SeedKudosAsync(ids, now, random, cancellationToken);
        LogSeeded(logger, demo.Count);
    }

    private async Task SeedChallengesAsync(List<(Guid Id, Guid DepartmentId)> people, DateOnly today, DateTimeOffset now, Random random, CancellationToken cancellationToken)
    {
        var race = Challenge.Create(ChallengeKind.DepartmentRace, now);
        race.Update(RaceTitle, "سباق اليوم الوطني", today.AddDays(-5), today.AddDays(9), "maroon", "flag", "18", null, null, [],
            [new CoinReward(1, 100), new CoinReward(2, 60), new CoinReward(3, 30), new CoinReward(null, 10)],
            ["averagePerPerson", "lateJoinCounts", "healthConnectOnly"], "National Day trophy banner", 0);

        var team = Challenge.Create(ChallengeKind.TeamGoal, now);
        team.Update("Around Qatar", "حول قطر", today.AddDays(-10), today.AddDays(20), "teal", "mapPin", null, null, 4_000,
            [new RouteStop("Doha", 0), new RouteStop("Al Wakrah", 500), new RouteStop("Mesaieed", 1_200), new RouteStop("Dukhan", 2_200), new RouteStop("Al Khor", 3_100), new RouteStop("Al Ruwais", 4_000)],
            [new CoinReward(null, 25)], ["stepsPerKm", "postcardAtStops", "healthConnectOnly"], "Around Qatar postcard set", 0);

        var personal = Challenge.Create(ChallengeKind.PersonalGoal, now);
        personal.Update("Weekend 25k", "٢٥ ألف خطوة في العطلة", today.AddDays(3), today.AddDays(4), "gold", "zap", null, 25_000, null, [],
            [new CoinReward(null, 15)], ["weekendTarget", "noRanking", "healthConnectOnly"], null, 5);

        db.AddRange(race, team, personal);
        foreach (var challenge in new[] { race, team })
        {
            foreach (var (id, department) in people.Where(_ => random.NextDouble() < 0.6))
            {
                db.Add(ChallengeParticipant.Create(challenge.Id, id, department, now));
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task SeedKudosAsync(List<Guid> people, DateTimeOffset now, Random random, CancellationToken cancellationToken)
    {
        var values = Enum.GetValues<KudosValue>();
        var stickers = Enum.GetValues<KudosSticker>();
        for (var i = 0; i < 15; i++)
        {
            var author = people[random.Next(people.Count)];
            var recipients = people.Where(p => p != author).OrderBy(_ => random.Next()).Take(1 + (i % 3)).ToList();
            var post = KudosPost.Create(author, values[i % values.Length], Messages[i % Messages.Length], i % 2 == 0 ? stickers[i % stickers.Length] : null, true, now.AddHours(-(14 - i) * 7));
            db.Add(post);
            db.AddRange(recipients.Select((r, n) => new KudosRecipient { PostId = post.Id, EmployeeId = r, Position = n }));
            foreach (var reactor in people.OrderBy(_ => random.Next()).Take(random.Next(0, 8)))
            {
                db.Add(new KudosReaction { PostId = post.Id, EmployeeId = reactor, Emoji = Emojis[random.Next(Emojis.Length)], CreatedAt = post.CreatedAt.AddMinutes(5) });
            }

            await db.SaveChangesAsync(cancellationToken);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Demo data already exists, so none was added")]
    private static partial void LogSkipped(ILogger logger);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Set SEED_DEMO_PASSWORD (12+ characters) to add demo accounts, steps, challenges and kudos")]
    private static partial void LogNoPassword(ILogger logger);

    [LoggerMessage(Level = LogLevel.Information, Message = "Added demo data for {Employees} employees")]
    private static partial void LogSeeded(ILogger logger, int employees);
}
