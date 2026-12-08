using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Notifications.Entities;
using CgbSteps.Api.Features.Notifications.Services;
using CgbSteps.Api.Features.Water.Dtos;
using CgbSteps.Api.Features.Water.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Water.Services;

/// <summary>Water log for today (Asia/Qatar). The week and streak use the current goal.</summary>
public sealed class WaterService(AppDbContext db, NotificationService notifications, TimeProvider clock)
{
    private const int HistoryDays = 366;
    private const int MaxHistorySpan = 42;
    private const int MaxEntriesPerDay = 200;
    private const int StreakLookbackDays = 365;

    public async Task<WaterOverview> OverviewAsync(Guid me, CancellationToken cancellationToken)
    {
        var today = Today();
        var settings = await SettingsAsync(me, cancellationToken);
        var entries = await db.Set<WaterEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date == today)
            .OrderBy(e => e.At)
            .Select(e => new WaterEntryDto(e.Id.ToString(), e.Ml, e.At))
            .ToListAsync(cancellationToken);
        var since = today.AddDays(-StreakLookbackDays);
        var totals = await db.Set<WaterEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date >= since && e.Date < today)
            .GroupBy(e => e.Date)
            .Select(g => new { Date = g.Key, Ml = g.Sum(e => e.Ml) })
            .ToDictionaryAsync(x => x.Date, x => x.Ml, cancellationToken);
        totals[today] = entries.Sum(e => e.Ml);

        var week = Enumerable.Range(0, 7).Select(i => today.AddDays(i - 6))
            .Select(d => new WaterDay(d, totals.GetValueOrDefault(d), settings.GoalMl)).ToList();
        var streak = 0;
        for (var d = today.AddDays(-1); totals.GetValueOrDefault(d) >= settings.GoalMl; d = d.AddDays(-1))
        {
            streak++;
        }

        return new WaterOverview(today, entries, week, ToDto(settings), streak);
    }

    public async Task<WaterEntryDto> AddAsync(Guid me, int ml, CancellationToken cancellationToken)
    {
        if (ml % 50 != 0)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var today = Today();
        var todays = db.Set<WaterEntry>().Where(e => e.EmployeeId == me && e.Date == today);
        if (await todays.CountAsync(cancellationToken) >= MaxEntriesPerDay)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var before = await todays.SumAsync(e => e.Ml, cancellationToken);
        var entry = new WaterEntry { EmployeeId = me, Date = today, Ml = ml, At = clock.GetUtcNow() };
        db.Add(entry);
        await db.SaveChangesAsync(cancellationToken);

        var goal = (await SettingsAsync(me, cancellationToken)).GoalMl;
        if (before < goal && before + ml >= goal)
        {
            await notifications.NotifyAsync(me, NotificationType.Water, new { ml = before + ml, goal }, null, cancellationToken);
        }

        return new WaterEntryDto(entry.Id.ToString(), entry.Ml, entry.At);
    }

    /// <summary>Changes the amount of one of today's drinks.</summary>
    public async Task<WaterEntryDto> EditAsync(Guid me, Guid id, int ml, CancellationToken cancellationToken)
    {
        if (ml % 50 != 0)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var today = Today();
        var entry = await db.Set<WaterEntry>().FirstOrDefaultAsync(e => e.Id == id && e.EmployeeId == me && e.Date == today, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        entry.Ml = ml;
        await db.SaveChangesAsync(cancellationToken);
        return new WaterEntryDto(entry.Id.ToString(), entry.Ml, entry.At);
    }

    /// <summary>Only today's entries can be removed.</summary>
    public async Task RemoveAsync(Guid me, Guid id, CancellationToken cancellationToken)
    {
        var today = Today();
        var deleted = await db.Set<WaterEntry>().Where(e => e.Id == id && e.EmployeeId == me && e.Date == today).ExecuteDeleteAsync(cancellationToken);
        if (deleted == 0)
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        }
    }

    public async Task<WaterSettingsDto> SaveSettingsAsync(Guid me, WaterSettingsPatch patch, CancellationToken cancellationToken)
    {
        if (patch.GoalMl is { } goal && goal % 100 != 0)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var settings = await db.Set<WaterSettings>().FirstOrDefaultAsync(s => s.EmployeeId == me, cancellationToken);
        if (settings is null)
        {
            settings = new WaterSettings { EmployeeId = me };
            db.Add(settings);
        }

        settings.GoalMl = patch.GoalMl ?? settings.GoalMl;
        settings.Reminders = patch.Reminders ?? settings.Reminders;
        if (patch.ReminderTimes is { } times)
        {
            settings.ReminderMinutes = ReminderTimes.Parse(times);
        }

        await db.SaveChangesAsync(cancellationToken);
        return ToDto(settings);
    }

    private static WaterSettingsDto ToDto(WaterSettings settings) =>
        new(settings.GoalMl, settings.Reminders, ReminderTimes.Format(settings.ReminderMinutes));

    private async Task<WaterSettings> SettingsAsync(Guid me, CancellationToken cancellationToken) =>
        await db.Set<WaterSettings>().AsNoTracking().FirstOrDefaultAsync(s => s.EmployeeId == me, cancellationToken)
        ?? new WaterSettings { EmployeeId = me };

    /// <summary>One day's log and total. Only the last year can be browsed.</summary>
    public async Task<WaterDayDetail> DayAsync(Guid me, DateOnly date, CancellationToken cancellationToken)
    {
        var today = Today();
        if (date > today || date < today.AddDays(-HistoryDays))
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        }

        var entries = await db.Set<WaterEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date == date)
            .OrderBy(e => e.At)
            .Select(e => new WaterEntryDto(e.Id.ToString(), e.Ml, e.At))
            .ToListAsync(cancellationToken);
        var settings = await SettingsAsync(me, cancellationToken);
        return new WaterDayDetail(date, entries.Sum(e => e.Ml), settings.GoalMl, entries);
    }

    /// <summary>Daily totals from <paramref name="from"/> to <paramref name="to"/>, zero-filled, at most 42 days (a month grid).</summary>
    public async Task<IReadOnlyList<WaterDay>> HistoryAsync(Guid me, DateOnly from, DateOnly to, CancellationToken cancellationToken)
    {
        if (from > to || to.DayNumber - from.DayNumber >= MaxHistorySpan)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var today = Today();
        var first = from < today.AddDays(-HistoryDays) ? today.AddDays(-HistoryDays) : from;
        var last = to > today ? today : to;
        if (first > last)
        {
            return [];
        }

        var totals = await db.Set<WaterEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date >= first && e.Date <= last)
            .GroupBy(e => e.Date)
            .Select(g => new { Date = g.Key, Total = g.Sum(e => e.Ml) })
            .ToDictionaryAsync(x => x.Date, x => x.Total, cancellationToken);
        var goal = (await SettingsAsync(me, cancellationToken)).GoalMl;
        return Enumerable.Range(0, last.DayNumber - first.DayNumber + 1)
            .Select(i => first.AddDays(i))
            .Select(d => new WaterDay(d, totals.GetValueOrDefault(d), goal))
            .ToList();
    }

    private DateOnly Today() => QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
}
