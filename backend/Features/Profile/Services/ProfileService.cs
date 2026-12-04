using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.History.Helpers;
using CgbSteps.Api.Features.Profile.Dtos;
using CgbSteps.Api.Features.Profile.Entities;
using CgbSteps.Api.Features.Rankings.Services;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Profile.Services;

public sealed class ProfileService(AppDbContext db, RankLookup ranks, TimeProvider clock)
{
    private static readonly HashSet<string> AllowedInterests =
        ["walk", "run", "cycle", "football", "padel", "swim", "yoga", "gym", "hike"];

    public async Task<ProfileResponse> GetAsync(Guid employeeId, Guid currentDeviceId, CancellationToken cancellationToken)
    {
        var profile = await FindAsync(employeeId, cancellationToken) ?? EmployeeProfile.Create(employeeId);
        var days = await db.DailyActivities.AsNoTracking()
            .Where(a => a.EmployeeId == employeeId)
            .Select(a => new StreakCalculator.Day(a.Date, a.Steps, a.IsFlagged))
            .ToListAsync(cancellationToken);
        var devices = await db.Set<Device>().AsNoTracking()
            .Where(d => d.Account.EmployeeId == employeeId && d.RevokedAt == null)
            .OrderByDescending(d => d.LastActiveAt)
            .Take(20)
            .Select(d => new ProfileDevice(d.Id.ToString(), d.Name, d.LastActiveAt, d.Id == currentDeviceId))
            .ToListAsync(cancellationToken);

        var rank = profile.HideSteps ? null : await ranks.WeeklyRankAsync(employeeId, cancellationToken);
        var stats = new ProfileStats(days.Where(d => !d.IsFlagged).Sum(d => (long)d.Steps), StreakCalculator.Best(days, profile.DailyGoal), rank);
        return new ProfileResponse(ToDetails(profile), ToSettings(profile), stats, devices);
    }

    public async Task<ProfileDetailsDto> SaveDetailsAsync(Guid employeeId, ProfileDetailsDto details, CancellationToken cancellationToken)
    {
        var interests = details.Interests.Distinct().ToList();
        var today = QatarTimeHelper.ToQatarDate(clock.GetUtcNow());
        if (interests.Any(i => !AllowedInterests.Contains(i))
            || details.DateOfBirth is { } dob && (dob > today.AddYears(-16) || dob < today.AddYears(-100)))
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var profile = await GetOrAddAsync(employeeId, cancellationToken);
        profile.UpdateDetails(details.Nationality, details.DateOfBirth, details.Gender, details.HeightCm, details.WeightKg, details.Activity, interests, clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
        return ToDetails(profile);
    }

    public async Task<ProfileSettingsDto> SaveSettingsAsync(Guid employeeId, ProfileSettingsPatch patch, CancellationToken cancellationToken)
    {
        if (patch.DailyGoal is { } goal && goal % 500 != 0)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var profile = await GetOrAddAsync(employeeId, cancellationToken);
        profile.UpdateSettings(patch.DailyGoal, patch.HideSteps, clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
        return ToSettings(profile);
    }

    private Task<EmployeeProfile?> FindAsync(Guid employeeId, CancellationToken cancellationToken) =>
        db.Set<EmployeeProfile>().FirstOrDefaultAsync(p => p.EmployeeId == employeeId, cancellationToken);

    private async Task<EmployeeProfile> GetOrAddAsync(Guid employeeId, CancellationToken cancellationToken)
    {
        var profile = await FindAsync(employeeId, cancellationToken);
        if (profile is null)
        {
            profile = EmployeeProfile.Create(employeeId);
            db.Add(profile);
        }

        return profile;
    }

    private static ProfileDetailsDto ToDetails(EmployeeProfile p) =>
        new(p.Nationality, p.DateOfBirth, p.Gender, p.HeightCm, p.WeightKg, p.ActivityLevel, p.Interests);

    private static ProfileSettingsDto ToSettings(EmployeeProfile p) => new(p.DailyGoal, p.HideSteps);
}
