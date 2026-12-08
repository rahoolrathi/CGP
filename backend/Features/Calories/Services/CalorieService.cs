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
    private const int MaxEntriesPerDay = 100;
    private const int StreakLookbackDays = 365;

    public async Task<CalorieOverview> OverviewAsync(Guid me, CancellationToken cancellationToken)
    {
        var today = Today();
        var settings = await SettingsAsync(me, cancellationToken);
        var entries = await db.Set<CalorieEntry>().AsNoTracking()
            .Where(e => e.EmployeeId == me && e.Date == today)
            .OrderBy(e => e.At)
            .Select(e => new CalorieEntryDto(e.Id.ToString(), e.Kcal, e.Kind, e.At))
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

        return new CalorieOverview(today, entries, week, new CalorieSettingsDto(settings.GoalKcal, settings.Reminders), streak);
    }

    public async Task<CalorieEntryDto> AddAsync(Guid me, int kcal, CalorieKind kind, CancellationToken cancellationToken)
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

        var entry = new CalorieEntry { EmployeeId = me, Date = today, Kcal = kcal, Kind = kind, At = clock.GetUtcNow() };
        db.Add(entry);
        await db.SaveChangesAsync(cancellationToken);
        return new CalorieEntryDto(entry.Id.ToString(), entry.Kcal, entry.Kind, entry.At);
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
        await db.SaveChangesAsync(cancellationToken);
        return new CalorieSettingsDto(settings.GoalKcal, settings.Reminders);
    }

    private async Task<CalorieSettings> SettingsAsync(Guid me, CancellationToken cancellationToken) =>
        await db.Set<CalorieSettings>().AsNoTracking().FirstOrDefaultAsync(s => s.EmployeeId == me, cancellationToken)
        ?? new CalorieSettings { EmployeeId = me };

    private DateOnly Today() => QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
}
