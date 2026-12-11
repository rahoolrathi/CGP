using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Jobs;
using CgbSteps.Api.Features.Activity.Entities;
using CgbSteps.Api.Features.Activity.Services;
using CgbSteps.Api.Features.Calories.Entities;
using CgbSteps.Api.Features.Employees.Helpers;
using CgbSteps.Api.Features.Profile.Entities;
using CgbSteps.Api.Features.Water.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Common.Data;

/// <summary>
/// Demo only (DEMO_DAILY_FILL=true): tops up today's steps, water and meals for every employee
/// with an account, growing through the Qatar day like real use. Employee IDs listed in
/// SKIPDEMODATA are left out. The amounts are seeded by employee and date, so every run lands
/// on the same day and only adds what time has reached. Higher real counts from a phone are never lowered.
/// </summary>
public sealed partial class DemoDayFiller(
    AppDbContext db, DailyGoalRewarder rewarder, ActivitySignal signal, TimeProvider clock, IConfiguration configuration, ILogger<DemoDayFiller> logger)
{
    private const string Source = "com.google.android.apps.fitness";

    public async Task FillAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var today = QatarTimeHelper.ToQatarDate(now);
        var local = TimeZoneInfo.ConvertTime(now, QatarTimeHelper.Zone);
        var share = Math.Clamp((local.Hour + (local.Minute / 60.0) - 6) / 16.0, 0, 1);

        var ids = await db.Accounts.AsNoTracking().Select(a => a.EmployeeId).ToListAsync(cancellationToken);
        var skipRosterIds = (configuration["SKIPDEMODATA"] ?? string.Empty)
            .Split([',', ' ', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(EmployeeRules.NormalizeEmployeeId)
            .ToHashSet();
        if (skipRosterIds.Count > 0)
        {
            var matches = await db.Employees.AsNoTracking()
                .Where(e => skipRosterIds.Contains(e.EmployeeId))
                .Select(e => new { e.Id, e.EmployeeId })
                .ToListAsync(cancellationToken);
            ids.RemoveAll(id => matches.Any(m => m.Id == id));
            if (matches.Count > 0)
            {
                var skipped = string.Join(", ", matches.Select(m => m.EmployeeId));
                LogSkipped(logger, skipped);
            }

            var unknownIds = string.Join(", ", skipRosterIds.Except(matches.Select(m => m.EmployeeId)));
            if (unknownIds.Length > 0)
            {
                LogUnknownSkip(logger, unknownIds);
            }
        }

        if (ids.Count == 0)
        {
            return;
        }

        var goals = await db.Set<EmployeeProfile>().AsNoTracking()
            .Where(p => ids.Contains(p.EmployeeId))
            .ToDictionaryAsync(p => p.EmployeeId, p => p.DailyGoal, cancellationToken);
        var activity = await db.DailyActivities
            .Where(a => ids.Contains(a.EmployeeId) && a.Date == today)
            .ToDictionaryAsync(a => a.EmployeeId, cancellationToken);
        var water = (await db.Set<WaterEntry>().AsNoTracking()
            .Where(w => ids.Contains(w.EmployeeId) && w.Date == today)
            .Select(w => new { w.EmployeeId, w.At })
            .ToListAsync(cancellationToken))
            .Select(w => (w.EmployeeId, w.At)).ToHashSet();
        var meals = (await db.Set<CalorieEntry>().AsNoTracking()
            .Where(c => ids.Contains(c.EmployeeId) && c.Date == today)
            .Select(c => new { c.EmployeeId, c.At })
            .ToListAsync(cancellationToken))
            .Select(c => (c.EmployeeId, c.At)).ToHashSet();

        var stepped = new List<Guid>();
        foreach (var id in ids)
        {
            var habit = new Random(Seed(id, 0)).NextDouble();
            var random = new Random(Seed(id, today.DayNumber));
            var goal = goals.GetValueOrDefault(id, EmployeeProfile.DefaultDailyGoal);
            var weekend = today.DayOfWeek is DayOfWeek.Friday or DayOfWeek.Saturday;
            var dayTarget = goal * (0.9 + (habit * 0.35)) * (0.8 + (random.NextDouble() * 0.4)) * (weekend ? 0.8 : 1);
            var steps = (int)(dayTarget * share);

            if (steps > 0 && (!activity.TryGetValue(id, out var day) || day.Steps < steps))
            {
                if (day is null)
                {
                    day = DailyActivity.Create(id, today);
                    db.Add(day);
                }

                day.Update(steps, Math.Round(steps * 0.76, 1), steps / 105, Math.Round(steps * 0.045, 1), Source, false, now);
                stepped.Add(id);
            }

            foreach (var (h, m, ml) in DemoFillCommand.WaterSlots)
            {
                var skip = random.NextDouble() < 0.2;
                var at = At(today, h, m);
                if (!skip && at <= now && !water.Contains((id, at)))
                {
                    db.Add(new WaterEntry { EmployeeId = id, Date = today, Ml = ml, At = at });
                }
            }

            foreach (var (h, m, kind, options) in DemoFillCommand.Meals)
            {
                var skip = kind == CalorieKind.Snack && random.NextDouble() < 0.3;
                var (name, kcal) = options[random.Next(options.Length)];
                var at = At(today, h, m);
                if (!skip && at <= now && !meals.Contains((id, at)))
                {
                    db.Add(new CalorieEntry { EmployeeId = id, Date = today, Kcal = kcal, Kind = kind, Name = name, At = at });
                }
            }
        }

        await db.SaveChangesAsync(cancellationToken);

        foreach (var id in stepped)
        {
            await rewarder.AwardAsync(id, [today], cancellationToken);
            signal.Notify(id);
        }

        LogFilled(logger, ids.Count, stepped.Count);
    }

    private static int Seed(Guid id, int salt)
    {
        var bytes = id.ToByteArray();
        return BitConverter.ToInt32(bytes, 0) ^ BitConverter.ToInt32(bytes, 12) ^ (salt * 7_919);
    }

    private static DateTimeOffset At(DateOnly date, int hour, int minute)
    {
        var local = date.ToDateTime(new TimeOnly(hour, minute));
        return new DateTimeOffset(local, QatarTimeHelper.Zone.GetUtcOffset(local)).ToUniversalTime();
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Demo day fill: {Employees} employees, steps raised for {Stepped}")]
    private static partial void LogFilled(ILogger logger, int employees, int stepped);

    [LoggerMessage(Level = LogLevel.Information, Message = "Demo day fill skipped {EmployeeIds}")]
    private static partial void LogSkipped(ILogger logger, string employeeIds);

    [LoggerMessage(Level = LogLevel.Warning, Message = "SKIPDEMODATA lists unknown employee IDs: {EmployeeIds}")]
    private static partial void LogUnknownSkip(ILogger logger, string employeeIds);
}
