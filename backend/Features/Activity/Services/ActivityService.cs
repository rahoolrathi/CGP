using CgbSteps.Api.Features.Activity.Helpers;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Jobs;
using CgbSteps.Api.Features.Activity.Dtos;
using CgbSteps.Api.Features.Activity.Entities;
using CgbSteps.Api.Features.Activity.Interfaces;
using CgbSteps.Api.Features.Employees.Interfaces;

namespace CgbSteps.Api.Features.Activity.Services;

public sealed class ActivityService(
    IActivityRepository activities,
    IEmployeeRepository employees,
    DailyGoalRewarder rewarder,
    ActivitySignal signal,
    StepSourcePolicy stepSources,
    TimeProvider clock) : IActivityService
{
    private const int MaxDaysBack = 30;
    private const int MaxRangeDays = 366;

    /// <summary>Days above this are saved but flagged for an admin to review.</summary>
    private const int FlagStepsAbove = 60_000;

    public async Task<IReadOnlyList<ActivityDayResponse>> SyncAsync(
        Guid employeeId,
        SyncActivityRequest request,
        CancellationToken cancellationToken)
    {
        await EnsureEmployeeExistsAsync(employeeId, cancellationToken);

        var now = clock.GetUtcNow();
        var today = QatarTimeHelper.ToQatarDate(now);
        var oldest = today.AddDays(-MaxDaysBack);

        // If a day is sent twice in one request, the last one wins.
        var days = request.Days
            .GroupBy(d => d.Date!.Value)
            .Select(g => g.Last())
            .ToList();

        if (days.Any(d => d.Date!.Value > today || d.Date.Value < oldest))
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.ActivityDateOutOfRange);
        }

        var dates = days.Select(d => d.Date!.Value).ToList();
        var existing = (await activities.GetDaysAsync(employeeId, dates, cancellationToken))
            .ToDictionary(a => a.Date);

        foreach (var day in days)
        {
            var date = day.Date!.Value;
            if (!existing.TryGetValue(date, out var activity))
            {
                activity = DailyActivity.Create(employeeId, date);
                activities.Add(activity);
            }
            else if (day.Steps < activity.Steps)
            {
                // A phone that has fewer steps for a day (new phone, reinstall, another step app,
                // a partial permission) must never wipe what was already saved: keep the higher day.
                continue;
            }

            var source = string.IsNullOrWhiteSpace(day.Source) ? null : day.Source.Trim();
            var isFlagged = day.Steps > FlagStepsAbove
                || (source is null && day.Steps > 0)
                || (day.Steps > 0 && !stepSources.AllTrusted(day.Sources ?? (source is null ? [] : [source])));

            activity.Update(day.Steps, day.DistanceMeters, day.ActiveMinutes, day.CaloriesKcal, source, isFlagged, now);
        }

        await activities.SaveChangesAsync(cancellationToken);
        await rewarder.AwardAsync(employeeId, dates, cancellationToken);
        signal.Notify(employeeId);

        return await activities.ListAsync(employeeId, dates.Min(), dates.Max(), cancellationToken);
    }

    public async Task<IReadOnlyList<ActivityDayResponse>> ListAsync(
        Guid employeeId,
        DateOnly? startDate,
        DateOnly? endDate,
        CancellationToken cancellationToken)
    {
        await EnsureEmployeeExistsAsync(employeeId, cancellationToken);

        var end = endDate ?? QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
        var start = startDate ?? end.AddDays(-(MaxDaysBack - 1));

        if (start > end || end.DayNumber - start.DayNumber >= MaxRangeDays)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.ActivityDateOutOfRange);
        }

        return await activities.ListAsync(employeeId, start, end, cancellationToken);
    }

    private async Task EnsureEmployeeExistsAsync(Guid employeeId, CancellationToken cancellationToken)
    {
        if (await employees.GetByIdAsync(employeeId, cancellationToken) is null)
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);
        }
    }
}
