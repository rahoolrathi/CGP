using System.Text.Json;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Activity.Entities;
using CgbSteps.Api.Features.Announcements.Entities;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Badges.Entities;
using CgbSteps.Api.Features.Calories.Entities;
using CgbSteps.Api.Features.Challenges.Entities;
using CgbSteps.Api.Features.Challenges.Services;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Employees.Helpers;
using CgbSteps.Api.Features.History.Helpers;
using CgbSteps.Api.Features.Kudos.Entities;
using CgbSteps.Api.Features.Notifications.Entities;
using CgbSteps.Api.Features.Profile.Entities;
using CgbSteps.Api.Features.Support.Entities;
using CgbSteps.Api.Features.Water.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Common.Data;

/// <summary>
/// Fills chosen roster employees with demo data on every screen, dated over the past weeks: profile, steps,
/// water, calories, coins, badges, challenges, kudos, announcements and notifications. Adds no employees or
/// departments; only someone without an account gets one (password from SEED_DEMO_PASSWORD).
/// Run with: dotnet run -- demo-fill (lists employees), then dotnet run -- demo-fill ID1 ID2 ID3 ID4.
/// Coin rows use the app's own references, so the live jobs never pay the same reward twice.
/// </summary>
public sealed partial class DemoFillCommand(AppDbContext db, IConfiguration configuration, TimeProvider clock, ILogger<DemoFillCommand> logger)
{
    private const int Days = 60;
    private const string Source = "com.google.android.apps.fitness";
    private const string FinishedRaceTitle = "Autumn Department Race";

    private sealed record Persona(int Goal, int Habit, int Streak, DateOnly Born, int HeightCm, double WeightKg, string Activity, List<string> Interests);

    private sealed record Person(Guid Id, string EmployeeId, string FullName, Guid DepartmentId);

    private sealed record Event(Guid EmployeeId, DateTimeOffset At, CoinPosting Posting, int Order = 0);

    private sealed class KudosPlan
    {
        public required int Author { get; init; }

        public required int[] Recipients { get; init; }

        public required KudosValue Value { get; init; }

        public required string Message { get; init; }

        public KudosSticker? Sticker { get; init; }

        public int CoinsEach { get; set; }

        public required int DaysAgo { get; init; }

        public required int Hour { get; init; }

        public KudosPost? Post { get; set; }
    }

    private static readonly Persona[] Personas =
    [
        new(10_000, 11_800, 9, new DateOnly(1988, 3, 14), 176, 78.5, "active", ["walk", "padel", "gym"]),
        new(8_000, 9_300, 4, new DateOnly(1992, 7, 22), 163, 61, "light", ["walk", "yoga", "swim"]),
        new(10_000, 10_900, 16, new DateOnly(1985, 11, 5), 181, 84, "active", ["run", "football", "cycle"]),
        new(12_000, 13_600, 2, new DateOnly(1995, 1, 30), 170, 66.5, "very", ["run", "hike", "gym"]),
    ];

    internal static readonly (int Hour, int Minute, int Ml)[] WaterSlots =
        [(8, 10, 330), (10, 35, 250), (12, 20, 500), (14, 45, 250), (16, 30, 330), (18, 40, 500), (20, 15, 330), (21, 50, 250)];

    internal static readonly (int Hour, int Minute, CalorieKind Kind, (string Name, int Kcal)[] Options)[] Meals =
    [
        (7, 45, CalorieKind.Meal, [("Foul medames with bread", 420), ("Oats with dates and milk", 360), ("Eggs and whole-wheat toast", 380), ("Zaatar manakish", 340)]),
        (10, 30, CalorieKind.Drink, [("Karak tea", 120), ("Arabic coffee", 10), ("Fresh orange juice", 140), ("Cappuccino", 110)]),
        (13, 15, CalorieKind.Meal, [("Chicken machboos", 650), ("Grilled hammour with rice", 560), ("Lentil soup and fattoush", 410), ("Chicken shawarma wrap", 480)]),
        (16, 30, CalorieKind.Snack, [("Dates and laban", 210), ("Mixed nuts", 180), ("Greek yogurt with honey", 160), ("Apple", 95)]),
        (19, 45, CalorieKind.Meal, [("Grilled chicken salad", 430), ("Lamb kofta with hummus", 620), ("Vegetable biryani", 520), ("Salmon with quinoa", 540)]),
    ];

    private static readonly KudosPlan[] KudosPlans =
    [
        new() { Author = 1, Recipients = [0], Value = KudosValue.Teamwork, Message = "Thank you for organising the lunchtime walk around Aspire Park. A great way to recharge the whole team!", Sticker = KudosSticker.Shukran, CoinsEach = 10, DaysAgo = 18, Hour = 13 },
        new() { Author = 0, Recipients = [2, 3], Value = KudosValue.Leadership, Message = "Great leadership on the quarterly report, and still hitting 10k steps every day. Inspiring!", Sticker = KudosSticker.Bravo, CoinsEach = 5, DaysAgo = 15, Hour = 17 },
        new() { Author = 2, Recipients = [1], Value = KudosValue.HelpingHand, Message = "Shukran for staying late to help me finish the budget review. Really appreciated.", Sticker = KudosSticker.Shukran, CoinsEach = 10, DaysAgo = 12, Hour = 19 },
        new() { Author = 3, Recipients = [0, 1, 2], Value = KudosValue.Teamwork, Message = "Amazing effort from everyone in the department race. Let's keep the momentum going!", Sticker = KudosSticker.Yalla, DaysAgo = 10, Hour = 9 },
        new() { Author = 1, Recipients = [3], Value = KudosValue.AboveAndBeyond, Message = "Congratulations on your new personal best this week. You set the pace for all of us!", Sticker = KudosSticker.Mabrook, CoinsEach = 15, DaysAgo = 8, Hour = 11 },
        new() { Author = 0, Recipients = [1], Value = KudosValue.CustomerFirst, Message = "Thank you for the excellent support on the client onboarding this week. Our customers noticed!", CoinsEach = 5, DaysAgo = 6, Hour = 15 },
        new() { Author = 2, Recipients = [0, 3], Value = KudosValue.Teamwork, Message = "Great teamwork on the National Day preparations. Proud to work with you both.", Sticker = KudosSticker.Mabrook, CoinsEach = 5, DaysAgo = 4, Hour = 12 },
        new() { Author = 3, Recipients = [2], Value = KudosValue.HelpingHand, Message = "Thanks for mentoring our new joiners and making them feel welcome from day one.", Sticker = KudosSticker.Shukran, CoinsEach = 10, DaysAgo = 3, Hour = 10 },
        new() { Author = 1, Recipients = [0, 2, 3], Value = KudosValue.Leadership, Message = "Thank you all for joining the morning walking club. 7 AM never felt so good!", Sticker = KudosSticker.Yalla, DaysAgo = 2, Hour = 8 },
        new() { Author = 0, Recipients = [3], Value = KudosValue.AboveAndBeyond, Message = "Brilliant presentation to management today: clear, confident and on point.", Sticker = KudosSticker.Bravo, CoinsEach = 10, DaysAgo = 1, Hour = 16 },
    ];

    private static readonly string[] Comments = ["Well deserved! 👏", "Couldn't agree more.", "Thank you so much, means a lot! 🙏", "Great work, keep it up! 💪"];

    private static readonly string[] Emojis = ["👏", "❤️", "🎉", "🔥", "💪", "🇶🇦"];

    public async Task<bool> RunAsync(IReadOnlyList<string> employeeIds, CancellationToken cancellationToken)
    {
        if (employeeIds.Count == 0)
        {
            await ListAsync(cancellationToken);
            return true;
        }

        var wanted = employeeIds.Select(EmployeeRules.NormalizeEmployeeId).Distinct().ToList();
        var found = await db.Employees.AsNoTracking()
            .Where(e => wanted.Contains(e.EmployeeId))
            .Select(e => new Person(e.Id, e.EmployeeId, e.FullName, e.DepartmentId))
            .ToListAsync(cancellationToken);
        foreach (var missing in wanted.Where(w => found.All(p => p.EmployeeId != w)))
        {
            LogNotOnRoster(logger, missing);
        }

        if (found.Count != wanted.Count || found.Count < 2)
        {
            LogNeedTwo(logger);
            return false;
        }

        if (await db.Set<Challenge>().AnyAsync(c => c.TitleEn == FinishedRaceTitle, cancellationToken))
        {
            LogAlreadyFilled(logger);
            return false;
        }

        var people = wanted.Select(w => found.First(p => p.EmployeeId == w)).ToList();
        if (!await EnsureAccountsAsync(people, cancellationToken))
        {
            return false;
        }

        var now = clock.GetUtcNow();
        var today = QatarTimeHelper.ToQatarDate(now);
        var settings = await db.Set<CoinSettings>().AsNoTracking().FirstOrDefaultAsync(cancellationToken) ?? new CoinSettings();
        var events = new List<Event>();
        var notifications = new List<Notification>();

        var departmentIds = people.Select(p => p.DepartmentId).Distinct().ToList();
        var departments = await db.Departments.AsNoTracking().Where(d => departmentIds.Contains(d.Id)).ToDictionaryAsync(d => d.Id, d => d.Name, cancellationToken);

        var goals = await FillProfilesAsync(people, now, cancellationToken);
        var days = await FillActivityAsync(people, goals, today, now, cancellationToken);
        await FillWaterAsync(people, today, now, notifications, cancellationToken);
        await FillCaloriesAsync(people, today, now, cancellationToken);
        await AddDailyGoalAndStreakCoinsAsync(people, goals, days, settings, today, now, events, cancellationToken);
        var (race, places) = AddChallenges(people, days, departments, today, events, notifications);
        var kudos = PlanKudos(people, today);
        await AddBadgesAsync(people, goals, days, kudos, race, places, today, now, events, notifications, cancellationToken);
        await PostCoinsAsync(people, events, kudos, today, cancellationToken);
        AddKudos(people, kudos, notifications);
        await AddAnnouncementsAsync(people, today, notifications, cancellationToken);
        AddSupportReports(people, today);

        foreach (var n in notifications.Where(n => n.CreatedAt < now.AddDays(-2)))
        {
            n.MarkRead(n.CreatedAt.AddHours(2));
        }

        db.AddRange(notifications);
        await db.SaveChangesAsync(cancellationToken);
        var filled = string.Join(", ", people.Select(p => $"{p.EmployeeId} {p.FullName}"));
        LogFilled(logger, people.Count, filled);
        return true;
    }

    private async Task ListAsync(CancellationToken cancellationToken)
    {
        var rows = await db.Employees.AsNoTracking()
            .OrderBy(e => e.EmployeeId)
            .Select(e => new
            {
                e.EmployeeId,
                e.FullName,
                Department = e.Department.Name,
                Role = db.Accounts.Where(a => a.EmployeeId == e.Id).Select(a => (AccountRole?)a.Role).FirstOrDefault(),
            })
            .Take(200)
            .ToListAsync(cancellationToken);
        foreach (var r in rows)
        {
            var role = r.Role?.ToString() ?? "no account";
            LogEmployee(logger, r.EmployeeId, r.FullName, r.Department, role);
        }

        LogUsage(logger);
    }

    private async Task<bool> EnsureAccountsAsync(List<Person> people, CancellationToken cancellationToken)
    {
        var ids = people.Select(p => p.Id).ToList();
        var withAccount = await db.Accounts.Where(a => ids.Contains(a.EmployeeId)).Select(a => a.EmployeeId).ToListAsync(cancellationToken);
        var without = people.Where(p => !withAccount.Contains(p.Id)).ToList();
        if (without.Count == 0)
        {
            return true;
        }

        var password = configuration["SEED_DEMO_PASSWORD"];
        if (string.IsNullOrWhiteSpace(password) || !PasswordRules.IsAcceptable(password))
        {
            LogNoPassword(logger, string.Join(", ", without.Select(p => p.EmployeeId)));
            return false;
        }

        var hash = PasswordHasher.Hash(password);
        foreach (var p in without)
        {
            db.Add(Account.Create(p.Id, hash, clock.GetUtcNow()));
        }

        return true;
    }

    private async Task<Dictionary<Guid, int>> FillProfilesAsync(List<Person> people, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var ids = people.Select(p => p.Id).ToList();
        var profiles = await db.Set<EmployeeProfile>().Where(p => ids.Contains(p.EmployeeId)).ToDictionaryAsync(p => p.EmployeeId, cancellationToken);
        var goals = new Dictionary<Guid, int>();
        foreach (var (person, i) in people.Select((p, i) => (p, i)))
        {
            var persona = Personas[i % Personas.Length];
            if (!profiles.TryGetValue(person.Id, out var profile))
            {
                profile = EmployeeProfile.Create(person.Id);
                db.Add(profile);
            }

            profile.UpdateDetails(
                profile.Nationality,
                profile.DateOfBirth ?? persona.Born,
                profile.Gender,
                profile.HeightCm ?? persona.HeightCm,
                profile.WeightKg ?? persona.WeightKg,
                profile.ActivityLevel ?? persona.Activity,
                profile.Interests.Count > 0 ? profile.Interests : [.. persona.Interests],
                now);
            profile.UpdateSettings(persona.Goal, false, now);
            goals[person.Id] = persona.Goal;
        }

        return goals;
    }

    /// <summary>Adds 60 days of steps plus today so far, keeping any day already synced. Returns every day per person.</summary>
    private async Task<Dictionary<Guid, List<StreakCalculator.Day>>> FillActivityAsync(
        List<Person> people, Dictionary<Guid, int> goals, DateOnly today, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var ids = people.Select(p => p.Id).ToList();
        var existing = await db.DailyActivities.AsNoTracking()
            .Where(a => ids.Contains(a.EmployeeId))
            .Select(a => new { a.EmployeeId, a.Date, a.Steps, a.IsFlagged })
            .ToListAsync(cancellationToken);
        var days = people.ToDictionary(
            p => p.Id,
            p => existing.Where(a => a.EmployeeId == p.Id).Select(a => new StreakCalculator.Day(a.Date, a.Steps, a.IsFlagged)).ToList());
        var hour = TimeZoneInfo.ConvertTime(now, QatarTimeHelper.Zone).Hour;

        foreach (var (person, i) in people.Select((p, i) => (p, i)))
        {
            var persona = Personas[i % Personas.Length];
            var goal = goals[person.Id];
            var random = new Random(4_000 + i);
            var have = days[person.Id].Select(d => d.Date).ToHashSet();
            for (var d = Days; d >= 0; d--)
            {
                var date = today.AddDays(-d);
                int steps;
                if (d == 0)
                {
                    var share = Math.Clamp((hour - 6) / 16.0, 0.08, 1);
                    steps = (int)(persona.Habit * share * (0.85 + (random.NextDouble() * 0.3)));
                }
                else if (d <= persona.Streak)
                {
                    steps = goal + random.Next(400, 4_500);
                }
                else if (d == persona.Streak + 1)
                {
                    steps = (int)(goal * (0.55 + (random.NextDouble() * 0.3)));
                }
                else
                {
                    var weekend = date.DayOfWeek is DayOfWeek.Friday or DayOfWeek.Saturday;
                    steps = (int)((weekend ? persona.Habit * 0.8 : persona.Habit) + random.Next(-3_500, 3_500));
                    if (random.NextDouble() < 0.07)
                    {
                        steps = random.Next(2_500, 5_000);
                    }
                }

                steps = Math.Max(d == 0 ? 300 : 1_500, steps);
                if (!have.Add(date))
                {
                    continue;
                }

                var day = DailyActivity.Create(person.Id, date);
                day.Update(steps, Math.Round(steps * 0.76, 1), steps / 105, Math.Round(steps * 0.045, 1), Source, false, d == 0 ? now : At(date, 23, 30));
                db.Add(day);
                days[person.Id].Add(new StreakCalculator.Day(date, steps, false));
            }

            days[person.Id] = [.. days[person.Id].OrderBy(x => x.Date)];
        }

        return days;
    }

    private async Task FillWaterAsync(List<Person> people, DateOnly today, DateTimeOffset now, List<Notification> notifications, CancellationToken cancellationToken)
    {
        var ids = people.Select(p => p.Id).ToList();
        var logged = (await db.Set<WaterEntry>().Where(w => ids.Contains(w.EmployeeId)).Select(w => new { w.EmployeeId, w.Date }).Distinct().ToListAsync(cancellationToken))
            .Select(w => (w.EmployeeId, w.Date)).ToHashSet();
        foreach (var (person, i) in people.Select((p, i) => (p, i)))
        {
            var random = new Random(5_000 + i);
            for (var d = 14; d >= 0; d--)
            {
                var date = today.AddDays(-d);
                if (logged.Contains((person.Id, date)))
                {
                    continue;
                }

                var total = 0;
                var notified = false;
                foreach (var (h, m, ml) in WaterSlots)
                {
                    var at = At(date, h, m);
                    if (at > now || random.NextDouble() < 0.2)
                    {
                        continue;
                    }

                    total += ml;
                    db.Add(new WaterEntry { EmployeeId = person.Id, Date = date, Ml = ml, At = at });
                    if (!notified && total >= WaterSettings.DefaultGoalMl && d <= 4)
                    {
                        notified = true;
                        notifications.Add(Notify(person.Id, NotificationType.Water, new { ml = total, goal = WaterSettings.DefaultGoalMl }, new NotificationExtras(), at));
                    }
                }
            }
        }
    }

    private async Task FillCaloriesAsync(List<Person> people, DateOnly today, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var ids = people.Select(p => p.Id).ToList();
        var logged = (await db.Set<CalorieEntry>().Where(c => ids.Contains(c.EmployeeId)).Select(c => new { c.EmployeeId, c.Date }).Distinct().ToListAsync(cancellationToken))
            .Select(c => (c.EmployeeId, c.Date)).ToHashSet();
        foreach (var (person, i) in people.Select((p, i) => (p, i)))
        {
            var random = new Random(6_000 + i);
            for (var d = 6; d >= 0; d--)
            {
                var date = today.AddDays(-d);
                if (logged.Contains((person.Id, date)))
                {
                    continue;
                }

                foreach (var (h, m, kind, options) in Meals)
                {
                    var at = At(date, h, m);
                    if (at > now || (kind == CalorieKind.Snack && random.NextDouble() < 0.3))
                    {
                        continue;
                    }

                    var (name, kcal) = options[random.Next(options.Length)];
                    db.Add(new CalorieEntry { EmployeeId = person.Id, Date = date, Kcal = kcal, Kind = kind, Name = name, At = at });
                }
            }
        }
    }

    private async Task AddDailyGoalAndStreakCoinsAsync(
        List<Person> people, Dictionary<Guid, int> goals, Dictionary<Guid, List<StreakCalculator.Day>> days, CoinSettings settings,
        DateOnly today, DateTimeOffset now, List<Event> events, CancellationToken cancellationToken)
    {
        var ids = people.Select(p => p.Id).ToList();
        var paid = (await db.Set<CoinLedgerEntry>()
                .Where(e => ids.Contains(e.EmployeeId) && (e.Kind == CoinEntryKind.DailyGoal || e.Kind == CoinEntryKind.Streak))
                .Select(e => new { e.EmployeeId, e.Ref })
                .ToListAsync(cancellationToken))
            .Select(e => (e.EmployeeId, e.Ref)).ToHashSet();

        foreach (var person in people)
        {
            var goal = goals[person.Id];
            var mine = days[person.Id];
            if (settings.DailyGoalReward > 0)
            {
                foreach (var day in mine.Where(d => StreakCalculator.Reached(d, goal)))
                {
                    var reference = $"dailyGoal:{day.Date:yyyy-MM-dd}";
                    if (!paid.Contains((person.Id, reference)))
                    {
                        events.Add(new Event(person.Id, day.Date == today ? now : At(day.Date, 20, 30), new CoinPosting(CoinEntryKind.DailyGoal, settings.DailyGoalReward, reference)));
                    }
                }
            }

            // Past streaks collected their milestones; the current one is left to collect live in the app.
            var byDate = mine.ToDictionary(d => d.Date);
            var (_, currentStart) = StreakCalculator.Current(byDate, today, goal);
            foreach (var (start, length) in Runs(mine, goal).Where(r => r.Start != currentStart))
            {
                foreach (var (milestone, reward) in settings.StreakRewards().Where(r => r.Reward > 0 && length >= r.Days))
                {
                    var reference = StreakCalculator.RewardRef(milestone, start);
                    if (!paid.Contains((person.Id, reference)))
                    {
                        events.Add(new Event(person.Id, At(start.AddDays(milestone - 1), 21, 10), new CoinPosting(CoinEntryKind.Streak, reward, reference, Days: milestone)));
                    }
                }
            }
        }
    }

    private (Challenge Race, Dictionary<Guid, int?> Places) AddChallenges(
        List<Person> people, Dictionary<Guid, List<StreakCalculator.Day>> days, Dictionary<Guid, string> departments, DateOnly today, List<Event> events, List<Notification> notifications)
    {
        string[] raceRules = ["averagePerPerson", "lateJoinCounts", "healthConnectOnly"];

        // Finished and settled: places, standings and rewards as the challenge job would have written them.
        var race = Challenge.Create(ChallengeKind.DepartmentRace, At(today.AddDays(-30), 9, 0));
        race.Update(FinishedRaceTitle, "سباق الإدارات لفصل الخريف", today.AddDays(-26), today.AddDays(-12), "teal", "flag", null, null, null, [],
            [new CoinReward(1, 100), new CoinReward(2, 60), new CoinReward(3, 30), new CoinReward(null, 10)], [.. raceRules], null, 0);
        var settledAt = At(race.EndsOn.AddDays(1), 6, 0);
        race.MarkStartNotified(At(race.StartsOn, 6, 0));
        race.MarkStandingsUpdated(settledAt);
        race.MarkSettled(settledAt);
        db.Add(race);

        var participants = people.Select(p => ChallengeParticipant.Create(race.Id, p.Id, p.DepartmentId, At(race.StartsOn.AddDays(-1), 10, 0))).ToList();
        foreach (var p in participants)
        {
            p.SetSteps(days[p.EmployeeId].Where(d => !d.IsFlagged && d.Date >= race.StartsOn && d.Date <= race.EndsOn).Sum(d => d.Steps));
        }

        var standings = participants.GroupBy(p => p.DepartmentId)
            .Select(g => new ChallengeStanding { ChallengeId = race.Id, DepartmentId = g.Key, Joined = g.Count(), Value = Math.Round(g.Average(p => (double)p.Steps), 0) })
            .OrderByDescending(s => s.Value).ThenBy(s => s.DepartmentId)
            .ToList();
        for (var i = 0; i < standings.Count; i++)
        {
            standings[i].Rank = i + 1;
        }

        var reference = $"challenge:{race.Id}";
        foreach (var p in participants)
        {
            var place = standings.First(s => s.DepartmentId == p.DepartmentId).Rank;
            var placeCoins = race.Rewards.Where(r => r.Place == place).Sum(r => r.Coins);
            var goalCoins = p.Steps > 0 ? race.Rewards.Where(r => r.Place is null).Sum(r => r.Coins) : 0;
            p.Settle(place, p.Steps > 0, placeCoins + goalCoins);
            if (placeCoins > 0)
            {
                events.Add(new Event(p.EmployeeId, settledAt, new CoinPosting(CoinEntryKind.ChallengeReward, placeCoins, reference, race.TitleEn, place)));
            }

            if (goalCoins > 0)
            {
                events.Add(new Event(p.EmployeeId, settledAt, new CoinPosting(CoinEntryKind.ChallengeGoal, goalCoins, reference, race.TitleEn), 1));
            }

            notifications.Add(Notify(p.EmployeeId, NotificationType.ChallengeRank, new { department = departments.GetValueOrDefault(p.DepartmentId, string.Empty), rank = place },
                new NotificationExtras(Coins: placeCoins + goalCoins, TargetId: race.Id.ToString()), settledAt));
        }

        db.AddRange(participants);
        db.AddRange(standings);

        // Live now: the challenge job keeps their steps and standings up to date from here.
        var nationalDay = Challenge.Create(ChallengeKind.DepartmentRace, At(today.AddDays(-5), 9, 0));
        nationalDay.Update("Qatar National Day Race", "سباق اليوم الوطني لدولة قطر", today.AddDays(-4), today.AddDays(7), "maroon", "flag", "18", null, null, [],
            [new CoinReward(1, 150), new CoinReward(2, 80), new CoinReward(3, 40), new CoinReward(null, 15)], [.. raceRules], "National Day trophy banner", 0);
        nationalDay.MarkStartNotified(At(nationalDay.StartsOn, 6, 0));
        db.Add(nationalDay);
        db.AddRange(people.Take(Math.Max(1, people.Count - 1))
            .Select(p => ChallengeParticipant.Create(nationalDay.Id, p.Id, p.DepartmentId, At(nationalDay.StartsOn, 8, 30))));

        var aroundQatar = Challenge.Create(ChallengeKind.TeamGoal, At(today.AddDays(-10), 9, 0));
        aroundQatar.Update("Around Qatar", "حول قطر", today.AddDays(-9), today.AddDays(21), "teal", "mapPin", null, null, 520,
            [new RouteStop("Doha", 0), new RouteStop("Al Wakrah", 20), new RouteStop("Mesaieed", 50), new RouteStop("Al Kharrara", 110), new RouteStop("Dukhan", 190), new RouteStop("Al Shahaniya", 240), new RouteStop("Al Khor", 320), new RouteStop("Al Ruwais", 420), new RouteStop("Doha", 520)],
            [new CoinReward(null, 25)], ["stepsPerKm", "postcardAtStops", "healthConnectOnly"], "Around Qatar postcard set", 0);
        aroundQatar.MarkStartNotified(At(aroundQatar.StartsOn, 6, 0));
        db.Add(aroundQatar);
        db.AddRange(people.Select(p => ChallengeParticipant.Create(aroundQatar.Id, p.Id, p.DepartmentId, At(aroundQatar.StartsOn, 9, 15))));

        var daysToFriday = ((int)DayOfWeek.Friday - (int)today.DayOfWeek + 7) % 7;
        var friday = today.AddDays(daysToFriday == 0 ? 7 : daysToFriday);
        var weekend = Challenge.Create(ChallengeKind.PersonalGoal, At(today.AddDays(-1), 9, 0));
        weekend.Update("Weekend 25K", "٢٥ ألف خطوة في العطلة", friday, friday.AddDays(1), "gold", "zap", null, 25_000, null, [],
            [new CoinReward(null, 15)], ["weekendTarget", "noRanking", "healthConnectOnly"], null, 5);
        db.Add(weekend);

        foreach (var (challenge, at) in new[] { (nationalDay, At(nationalDay.StartsOn.AddDays(-1), 9, 5)), (aroundQatar, At(aroundQatar.StartsOn.AddDays(-1), 9, 5)), (weekend, At(today.AddDays(-1), 9, 5)) })
        {
            notifications.AddRange(people.Select(p => Notify(p.Id, NotificationType.ChallengeNew, ChallengeRefresher.TitleParams(challenge), new NotificationExtras(TargetId: challenge.Id.ToString()), at)));
        }

        return (race, participants.ToDictionary(p => p.EmployeeId, p => p.Place));
    }

    private static List<KudosPlan> PlanKudos(List<Person> people, DateOnly today)
    {
        var n = people.Count;
        var plans = new List<KudosPlan>();
        foreach (var plan in KudosPlans)
        {
            var author = plan.Author % n;
            var recipients = plan.Recipients.Select(r => r % n).Where(r => r != author).Distinct().ToArray();
            if (recipients.Length == 0)
            {
                continue;
            }

            plans.Add(new KudosPlan
            {
                Author = author,
                Recipients = recipients,
                Value = plan.Value,
                Message = plan.Message,
                Sticker = plan.Sticker,
                CoinsEach = plan.CoinsEach,
                DaysAgo = plan.DaysAgo,
                Hour = plan.Hour,
                Post = KudosPost.Create(people[author].Id, plan.Value, plan.Message, plan.Sticker, true, At(today.AddDays(-plan.DaysAgo), plan.Hour, 5)),
            });
        }

        return plans;
    }

    private async Task AddBadgesAsync(
        List<Person> people, Dictionary<Guid, int> goals, Dictionary<Guid, List<StreakCalculator.Day>> days, List<KudosPlan> kudos, Challenge race,
        Dictionary<Guid, int?> places, DateOnly today, DateTimeOffset now, List<Event> events, List<Notification> notifications, CancellationToken cancellationToken)
    {
        var ids = people.Select(p => p.Id).ToList();
        var definitions = await db.Set<BadgeDefinition>().AsNoTracking().Where(b => b.IsEnabled).ToListAsync(cancellationToken);
        var existing = await db.Set<EmployeeBadge>().Where(b => ids.Contains(b.EmployeeId)).ToDictionaryAsync(b => (b.EmployeeId, b.BadgeId), cancellationToken);
        var paid = (await db.Set<CoinLedgerEntry>().Where(e => ids.Contains(e.EmployeeId) && e.Kind == CoinEntryKind.Badge).Select(e => new { e.EmployeeId, e.Ref }).ToListAsync(cancellationToken))
            .Select(e => (e.EmployeeId, e.Ref)).ToHashSet();
        var sentBefore = await db.Set<KudosPost>().Where(p => ids.Contains(p.AuthorId) && p.HiddenAt == null).GroupBy(p => p.AuthorId)
            .Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);
        var receivedBefore = await db.Set<KudosRecipient>().Where(r => ids.Contains(r.EmployeeId)).GroupBy(r => r.EmployeeId)
            .Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);
        var settledAt = race.SettledAt ?? now;

        foreach (var (person, index) in people.Select((p, i) => (p, i)))
        {
            // Each metric as a timeline of (when, running value), so the earning moment is the crossing point.
            var counted = days[person.Id].Where(d => !d.IsFlagged).ToList();
            var timelines = new Dictionary<BadgeMetric, List<(DateTimeOffset At, long Value)>>
            {
                [BadgeMetric.TotalSteps] = Running(counted.Select(d => (DayEnd(d.Date, today, now), (long)d.Steps))),
                [BadgeMetric.TenKDays] = Running(counted.Where(d => d.Steps >= 10_000).Select(d => (DayEnd(d.Date, today, now), 1L))),
                [BadgeMetric.BestStreak] = StreakTimeline(days[person.Id], goals[person.Id], today, now),
                [BadgeMetric.KudosSent] = Running(kudos.Where(k => k.Author == index).Select(k => (k.Post!.CreatedAt, 1L)), sentBefore.GetValueOrDefault(person.Id)),
                [BadgeMetric.KudosReceived] = Running(kudos.Where(k => k.Recipients.Contains(index)).Select(k => (k.Post!.CreatedAt, 1L)), receivedBefore.GetValueOrDefault(person.Id)),
                [BadgeMetric.ChallengesFinished] = [(settledAt, 1)],
                [BadgeMetric.DepartmentRaces] = [(settledAt, 1)],
            };
            var place = places.GetValueOrDefault(person.Id);
            if (place is >= 1 and <= 3)
            {
                timelines[BadgeMetric.ChallengePodiums] = [(settledAt, 1)];
            }

            if (place == 1)
            {
                timelines[BadgeMetric.ChallengeWins] = [(settledAt, 1)];
            }

            foreach (var badge in definitions)
            {
                if (!timelines.TryGetValue(badge.Metric, out var timeline) || timeline.Count == 0)
                {
                    continue;
                }

                var progress = timeline[^1].Value;
                if (!existing.TryGetValue((person.Id, badge.Id), out var mine))
                {
                    mine = EmployeeBadge.Create(person.Id, badge.Id);
                    db.Add(mine);
                }

                var earnedAt = timeline.FirstOrDefault(t => t.Value >= badge.Target).At;
                var earnedOn = earnedAt == default ? today : QatarTimeHelper.ToQatarDate(earnedAt);
                if (!mine.Update(progress, badge.Target, earnedOn, now))
                {
                    continue;
                }

                if (earnedAt < now.AddDays(-2))
                {
                    mine.MarkSeen(earnedAt.AddHours(3));
                }

                var reference = $"badge:{badge.Id}";
                if (badge.Coins > 0 && !paid.Contains((person.Id, reference)))
                {
                    events.Add(new Event(person.Id, earnedAt, new CoinPosting(CoinEntryKind.Badge, badge.Coins, reference, badge.Id), 2));
                }

                notifications.Add(Notify(person.Id, NotificationType.Badge, new { badgeId = badge.Id }, new NotificationExtras(Coins: badge.Coins, TargetId: badge.Id), earnedAt));
            }
        }
    }

    /// <summary>Writes the coin rows in time order with running balances; kudos coins are dropped if the giver couldn't afford them then.</summary>
    private async Task PostCoinsAsync(List<Person> people, List<Event> events, List<KudosPlan> kudos, DateOnly today, CancellationToken cancellationToken)
    {
        var ids = people.Select(p => p.Id).ToList();
        var balances = new Dictionary<Guid, int>();
        foreach (var id in ids)
        {
            balances[id] = await db.Set<CoinLedgerEntry>().Where(e => e.EmployeeId == id).OrderByDescending(e => e.Seq).Select(e => e.BalanceAfter).FirstOrDefaultAsync(cancellationToken);
        }

        var timeline = events.Select(e => (e.At, e.Order, Event: (Event?)e, Kudos: (KudosPlan?)null))
            .Concat(kudos.Select(k => (At: k.Post!.CreatedAt, Order: 0, Event: (Event?)null, Kudos: (KudosPlan?)k)))
            .OrderBy(x => x.At).ThenBy(x => x.Order)
            .ToList();

        foreach (var item in timeline)
        {
            if (item.Event is { } e)
            {
                balances[e.EmployeeId] += e.Posting.Amount;
                db.Add(CoinLedgerEntry.Create(e.EmployeeId, e.Posting, balances[e.EmployeeId], e.At));
                continue;
            }

            var plan = item.Kudos!;
            var giver = people[plan.Author];
            var total = plan.CoinsEach * plan.Recipients.Length;
            if (total == 0 || balances[giver.Id] < total)
            {
                plan.CoinsEach = 0;
                continue;
            }

            var reference = $"kudos:{plan.Post!.Id}";
            var givenTo = plan.Recipients.Length == 1 ? people[plan.Recipients[0]].FullName : null;
            balances[giver.Id] -= total;
            db.Add(CoinLedgerEntry.Create(giver.Id, new CoinPosting(CoinEntryKind.KudosGiven, -total, reference, givenTo), balances[giver.Id], item.At));
            foreach (var r in plan.Recipients)
            {
                var recipient = people[r];
                balances[recipient.Id] += plan.CoinsEach;
                db.Add(CoinLedgerEntry.Create(recipient.Id, new CoinPosting(CoinEntryKind.KudosReceived, plan.CoinsEach, reference, giver.FullName), balances[recipient.Id], item.At));
            }
        }
    }

    private void AddKudos(List<Person> people, List<KudosPlan> kudos, List<Notification> notifications)
    {
        var random = new Random(7_000);
        foreach (var (plan, i) in kudos.OrderBy(k => k.Post!.CreatedAt).Select((k, i) => (k, i)))
        {
            var post = plan.Post!;
            var at = post.CreatedAt;
            var author = people[plan.Author];
            db.Add(post);
            db.AddRange(plan.Recipients.Select((r, position) => new KudosRecipient { PostId = post.Id, EmployeeId = people[r].Id, Position = position, FromKudos = plan.CoinsEach }));
            if (plan.CoinsEach > 0)
            {
                db.Add(new KudosCoinEvent { PostId = post.Id, GiverId = author.Id, Coins = plan.CoinsEach * plan.Recipients.Length, CreatedAt = at });
            }

            foreach (var r in plan.Recipients)
            {
                notifications.Add(Notify(people[r].Id, NotificationType.Kudos, new { name = author.FullName },
                    new NotificationExtras(plan.CoinsEach > 0 ? plan.CoinsEach : null, post.Id.ToString(), author.Id, Initials(author.FullName)), at));
            }

            var reactors = people.Where(p => p.Id != author.Id).OrderBy(_ => random.Next()).Take(random.Next(1, people.Count)).ToList();
            foreach (var (reactor, n) in reactors.Select((p, n) => (p, n)))
            {
                db.Add(new KudosReaction { PostId = post.Id, EmployeeId = reactor.Id, Emoji = Emojis[random.Next(Emojis.Length)], CreatedAt = at.AddMinutes(12 + (n * 17)) });
            }

            if (reactors.Count > 0)
            {
                var first = reactors[0];
                notifications.Add(Notify(author.Id, NotificationType.KudosReaction, new { name = first.FullName },
                    new NotificationExtras(null, post.Id.ToString(), first.Id, Initials(first.FullName)), at.AddMinutes(12)));
            }

            if (i % 2 == 0)
            {
                var commenter = people[plan.Recipients[0]];
                db.Add(new KudosComment { PostId = post.Id, AuthorId = commenter.Id, Text = Comments[i % Comments.Length], CreatedAt = at.AddMinutes(40) });
            }
        }
    }

    private async Task AddAnnouncementsAsync(List<Person> people, DateOnly today, List<Notification> notifications, CancellationToken cancellationToken)
    {
        var author = await db.Accounts.Where(a => a.Role == AccountRole.Admin).Select(a => (Guid?)a.EmployeeId).FirstOrDefaultAsync(cancellationToken) ?? people[0].Id;
        var audience = await db.Accounts.CountAsync(cancellationToken) + db.ChangeTracker.Entries<Account>().Count(e => e.State == EntityState.Added);
        var items = new[]
        {
            (Pinned: true, Days: 2, Until: today.AddDays(7),
                TitleEn: "Qatar National Day Walk on 18 December",
                TitleAr: "مسيرة اليوم الوطني لدولة قطر في 18 ديسمبر",
                BodyEn: "Join your colleagues for a 5 km celebration walk along the Corniche on 18 December at 7:00 AM. Water, refreshments and National Day caps will be provided. Join the National Day Race in the Challenges tab to take part.",
                BodyAr: "انضم إلى زملائك في مسيرة احتفالية لمسافة 5 كم على الكورنيش يوم 18 ديسمبر الساعة 7:00 صباحًا. سيتم توفير المياه والمرطبات وقبعات اليوم الوطني. انضم إلى سباق اليوم الوطني من تبويب التحديات للمشاركة."),
            (Pinned: false, Days: 5, Until: today.AddDays(3),
                TitleEn: "Health Week: free check-ups",
                TitleAr: "أسبوع الصحة: فحوصات مجانية",
                BodyEn: "The wellness team is offering free health screenings (blood pressure, BMI and blood sugar) at the ground-floor clinic, Sunday to Thursday, 9:00 AM to 1:00 PM. No appointment needed.",
                BodyAr: "يقدم فريق الصحة والعافية فحوصات صحية مجانية (ضغط الدم ومؤشر كتلة الجسم وسكر الدم) في عيادة الطابق الأرضي من الأحد إلى الخميس، من 9:00 صباحًا حتى 1:00 ظهرًا. لا حاجة لموعد مسبق."),
            (Pinned: false, Days: 11, Until: today.AddDays(1),
                TitleEn: "Congratulations to our Autumn Race winners",
                TitleAr: "تهانينا للفائزين في سباق الخريف",
                BodyEn: "Thank you to everyone who took part in the Autumn Department Race. Congratulations to the winning departments. Keep moving: the next challenge has already started!",
                BodyAr: "شكرًا لكل من شارك في سباق الإدارات لفصل الخريف، وتهانينا للإدارات الفائزة. واصلوا الحركة، فالتحدي القادم قد بدأ بالفعل!"),
        };

        foreach (var item in items)
        {
            var at = At(today.AddDays(-item.Days), 9, 30);
            var announcement = Announcement.Create(item.TitleEn, item.TitleAr, item.BodyEn, item.BodyAr, [], item.Pinned, false, at, item.Until, author, at.AddMinutes(-20));
            announcement.MarkPublished(audience, at);
            db.Add(announcement);
            foreach (var person in people)
            {
                notifications.Add(Notify(person.Id, NotificationType.Announcement, new { item.TitleEn, item.TitleAr, item.BodyEn, item.BodyAr },
                    new NotificationExtras(TargetId: announcement.Id.ToString()), at));
                if (item.Days > 2)
                {
                    var receipt = AnnouncementReceipt.Create(announcement.Id, person.Id);
                    receipt.MarkRead(at.AddHours(3));
                    db.Add(receipt);
                }
            }
        }
    }

    private void AddSupportReports(List<Person> people, DateOnly today)
    {
        var reports = new[]
        {
            (Person: people[1], Category: ReportCategory.Steps, DaysAgo: 12, Hour: 8, Resolved: true, Os: "Android 14",
                Message: "My steps from yesterday's evening walk did not appear until I reopened the app. Health Connect shows 9,400 steps but the app showed 6,100 for a few hours."),
            (Person: people[^1], Category: ReportCategory.Coins, DaysAgo: 2, Hour: 14, Resolved: false, Os: "iOS 18.1",
                Message: "I reached my daily goal on Tuesday but I am not sure the 5 coins were added. Could you please check my coin history for that day?"),
        };

        foreach (var r in reports)
        {
            var at = At(today.AddDays(-r.DaysAgo), r.Hour, 20);
            db.Add(new SupportReport
            {
                EmployeeId = r.Person.Id,
                Category = r.Category,
                Message = r.Message,
                DeviceApp = "1.0.0",
                DeviceBuild = "42",
                DeviceOs = r.Os,
                CreatedAt = at,
                ResolvedAt = r.Resolved ? at.AddDays(1) : null,
            });
        }
    }

    private static Notification Notify(Guid employeeId, NotificationType type, object parameters, NotificationExtras extras, DateTimeOffset at) =>
        Notification.Create(employeeId, type, JsonSerializer.Serialize(parameters, JsonSerializerOptions.Web), extras, at);

    private static IEnumerable<(DateOnly Start, int Length)> Runs(List<StreakCalculator.Day> days, int goal)
    {
        DateOnly? start = null;
        DateOnly? previous = null;
        var length = 0;
        foreach (var day in days.OrderBy(d => d.Date))
        {
            var continues = previous is { } p && p.AddDays(1) == day.Date;
            if (StreakCalculator.Reached(day, goal))
            {
                if (!continues || length == 0)
                {
                    if (start is { } s && length > 0)
                    {
                        yield return (s, length);
                    }

                    start = day.Date;
                    length = 0;
                }

                length++;
            }
            else
            {
                if (start is { } s && length > 0)
                {
                    yield return (s, length);
                }

                start = null;
                length = 0;
            }

            previous = day.Date;
        }

        if (start is { } last && length > 0)
        {
            yield return (last, length);
        }
    }

    private static List<(DateTimeOffset At, long Value)> StreakTimeline(List<StreakCalculator.Day> days, int goal, DateOnly today, DateTimeOffset now)
    {
        var result = new List<(DateTimeOffset, long)>();
        long best = 0;
        long run = 0;
        DateOnly? previous = null;
        foreach (var day in days.OrderBy(d => d.Date))
        {
            var continues = previous is { } p && p.AddDays(1) == day.Date;
            run = StreakCalculator.Reached(day with { IsFlagged = false }, goal) ? (continues ? run + 1 : 1) : 0;
            if (run > best)
            {
                best = run;
                result.Add((DayEnd(day.Date, today, now), best));
            }

            previous = day.Date;
        }

        return result;
    }

    private static List<(DateTimeOffset At, long Value)> Running(IEnumerable<(DateTimeOffset At, long Amount)> items, long start = 0)
    {
        var total = start;
        var result = new List<(DateTimeOffset, long)>();
        foreach (var (at, amount) in items.OrderBy(x => x.At))
        {
            total += amount;
            result.Add((at, total));
        }

        return result;
    }

    private static DateTimeOffset DayEnd(DateOnly date, DateOnly today, DateTimeOffset now) => date == today ? now : At(date, 21, 0);

    private static DateTimeOffset At(DateOnly date, int hour, int minute)
    {
        var local = date.ToDateTime(new TimeOnly(hour, minute));
        return new DateTimeOffset(local, QatarTimeHelper.Zone.GetUtcOffset(local)).ToUniversalTime();
    }

    private static string Initials(string name)
    {
        var words = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return words.Length == 0 ? "?" : $"{words[0][0]}{(words.Length > 1 ? words[^1][0] : string.Empty)}".ToUpperInvariant();
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "{EmployeeId} | {FullName} | {Department} | {Role}")]
    private static partial void LogEmployee(ILogger logger, string employeeId, string fullName, string department, string role);

    [LoggerMessage(Level = LogLevel.Information, Message = "Pick 4 employee IDs from the list above and run: dotnet run -- demo-fill ID1 ID2 ID3 ID4")]
    private static partial void LogUsage(ILogger logger);

    [LoggerMessage(Level = LogLevel.Error, Message = "{EmployeeId} is not on the roster")]
    private static partial void LogNotOnRoster(ILogger logger, string employeeId);

    [LoggerMessage(Level = LogLevel.Error, Message = "Give at least 2 employee IDs that are on the roster")]
    private static partial void LogNeedTwo(ILogger logger);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Demo data was already filled once (the Autumn Department Race exists), so nothing was added")]
    private static partial void LogAlreadyFilled(ILogger logger);

    [LoggerMessage(Level = LogLevel.Error, Message = "{EmployeeIds} have no account yet. Set SEED_DEMO_PASSWORD (12+ characters) in backend/.env so they can get one")]
    private static partial void LogNoPassword(ILogger logger, string employeeIds);

    [LoggerMessage(Level = LogLevel.Information, Message = "Demo data filled for {Count} employees: {People}")]
    private static partial void LogFilled(ILogger logger, int count, string people);
}
