using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Calories.Dtos;
using CgbSteps.Api.Features.Calories.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Calories.Services;

/// <summary>Calories eaten today (Asia/Qatar). The week and streak use the current goal.</summary>
public sealed class CalorieService(AppDbContext db, TimeProvider clock)
{
    private const int HistoryDays = 366;
    private const int MaxHistorySpan = 42;
    private const int MaxEntriesPerDay = 100;
    private const int StreakLookbackDays = 365;

    public async Task<CalorieOverview> OverviewAsync(Guid me, CancellationToken cancellationToken)
    {
        var today = Today();
        var settings = await SettingsAsync(me, cancellationToken);
        var entries = await db.Set<CalorieEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date == today)
            .OrderBy(e => e.At)
            .Select(e => new CalorieEntryDto(e.Id.ToString(), e.Kcal, e.Kind, e.Name, e.At))
            .ToListAsync(cancellationToken);
        var since = today.AddDays(-StreakLookbackDays);
        var totals = await db.Set<CalorieEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date >= since && e.Date < today)
            .GroupBy(e => e.Date)
            .Select(g => new { Date = g.Key, Kcal = g.Sum(e => e.Kcal) })
            .ToDictionaryAsync(x => x.Date, x => x.Kcal, cancellationToken);
        totals[today] = entries.Sum(e => e.Kcal);

        var week = Enumerable.Range(0, 7).Select(i => today.AddDays(i - 6))
            .Select(d => new CalorieDay(d, totals.GetValueOrDefault(d), settings.GoalKcal)).ToList();

        // Days in a row with something logged, up to yesterday.
        var streak = 0;
        for (var d = today.AddDays(-1); totals.GetValueOrDefault(d) > 0; d = d.AddDays(-1))
        {
            streak++;
        }

        return new CalorieOverview(today, entries, week, ToDto(settings), streak);
    }

    public async Task<CalorieEntryDto> AddAsync(Guid me, int kcal, CalorieKind kind, string? name, CancellationToken cancellationToken)
    {
        if (!Enum.IsDefined(kind))
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var today = Today();
        var count = await db.Set<CalorieEntry>().CountAsync(e => e.EmployeeId == me && e.Date == today, cancellationToken);
        if (count >= MaxEntriesPerDay)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var entry = new CalorieEntry { EmployeeId = me, Date = today, Kcal = kcal, Kind = kind, Name = CleanName(name), At = clock.GetUtcNow() };
        db.Add(entry);
        await db.SaveChangesAsync(cancellationToken);
        return new CalorieEntryDto(entry.Id.ToString(), entry.Kcal, entry.Kind, entry.Name, entry.At);
    }

    /// <summary>Changes one of today's entries.</summary>
    public async Task<CalorieEntryDto> EditAsync(Guid me, Guid id, EditCaloriesRequest request, CancellationToken cancellationToken)
    {
        if (!Enum.IsDefined(request.Kind))
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var today = Today();
        var entry = await db.Set<CalorieEntry>().FirstOrDefaultAsync(e => e.Id == id && e.EmployeeId == me && e.Date == today, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        entry.Kcal = request.Kcal;
        entry.Kind = request.Kind;
        entry.Name = CleanName(request.Name);
        await db.SaveChangesAsync(cancellationToken);
        return new CalorieEntryDto(entry.Id.ToString(), entry.Kcal, entry.Kind, entry.Name, entry.At);
    }

    /// <summary>Only today's entries can be removed.</summary>
    public async Task RemoveAsync(Guid me, Guid id, CancellationToken cancellationToken)
    {
        var today = Today();
        var deleted = await db.Set<CalorieEntry>().Where(e => e.Id == id && e.EmployeeId == me && e.Date == today).ExecuteDeleteAsync(cancellationToken);
        if (deleted == 0)
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        }
    }

    public async Task<CalorieSettingsDto> SaveSettingsAsync(Guid me, CalorieSettingsPatch patch, CancellationToken cancellationToken)
    {
        if (patch.GoalKcal is { } goal && goal % 50 != 0)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var settings = await db.Set<CalorieSettings>().FirstOrDefaultAsync(s => s.EmployeeId == me, cancellationToken);
        if (settings is null)
        {
            settings = new CalorieSettings { EmployeeId = me };
            db.Add(settings);
        }

        settings.GoalKcal = patch.GoalKcal ?? settings.GoalKcal;
        settings.Reminders = patch.Reminders ?? settings.Reminders;
        if (patch.ReminderTimes is { } times)
        {
            settings.ReminderMinutes = ReminderTimes.Parse(times);
        }

        await db.SaveChangesAsync(cancellationToken);
        return ToDto(settings);
    }

    private static CalorieSettingsDto ToDto(CalorieSettings settings) =>
        new(settings.GoalKcal, settings.Reminders, ReminderTimes.Format(settings.ReminderMinutes));

    private async Task<CalorieSettings> SettingsAsync(Guid me, CancellationToken cancellationToken) =>
        await db.Set<CalorieSettings>().AsNoTracking().FirstOrDefaultAsync(s => s.EmployeeId == me, cancellationToken)
        ?? new CalorieSettings { EmployeeId = me };

    /// <summary>One day's log and total. Only the last year can be browsed.</summary>
    public async Task<CalorieDayDetail> DayAsync(Guid me, DateOnly date, CancellationToken cancellationToken)
    {
        var today = Today();
        if (date > today || date < today.AddDays(-HistoryDays))
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        }

        var entries = await db.Set<CalorieEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date == date)
            .OrderBy(e => e.At)
            .Select(e => new CalorieEntryDto(e.Id.ToString(), e.Kcal, e.Kind, e.Name, e.At))
            .ToListAsync(cancellationToken);
        var settings = await SettingsAsync(me, cancellationToken);
        return new CalorieDayDetail(date, entries.Sum(e => e.Kcal), settings.GoalKcal, entries);
    }

    /// <summary>Daily totals from <paramref name="from"/> to <paramref name="to"/>, zero-filled, at most 42 days (a month grid).</summary>
    public async Task<IReadOnlyList<CalorieDay>> HistoryAsync(Guid me, DateOnly from, DateOnly to, CancellationToken cancellationToken)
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

        var totals = await db.Set<CalorieEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date >= first && e.Date <= last)
            .GroupBy(e => e.Date)
            .Select(g => new { Date = g.Key, Total = g.Sum(e => e.Kcal) })
            .ToDictionaryAsync(x => x.Date, x => x.Total, cancellationToken);
        var goal = (await SettingsAsync(me, cancellationToken)).GoalKcal;
        return Enumerable.Range(0, last.DayNumber - first.DayNumber + 1)
            .Select(i => first.AddDays(i))
            .Select(d => new CalorieDay(d, totals.GetValueOrDefault(d), goal))
            .ToList();
    }

    /// <summary>Plain text only: control characters dropped, spaces collapsed; blank means no name.</summary>
    private static string? CleanName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return null;
        }

        var text = string.Join(' ', new string([.. name.Where(c => !char.IsControl(c))])
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
        if (text.Length > CalorieEntry.MaxNameLength)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        return text.Length == 0 ? null : text;
    }

    private DateOnly Today() => QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
}
