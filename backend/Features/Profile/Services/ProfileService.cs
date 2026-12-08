using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Storage;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.History.Helpers;
using CgbSteps.Api.Features.Profile.Dtos;
using CgbSteps.Api.Features.Profile.Entities;
using CgbSteps.Api.Features.Rankings.Services;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Profile.Services;

public sealed class ProfileService(AppDbContext db, RankLookup ranks, IPhotoStorage photos, TimeProvider clock)
{
    private static readonly HashSet<string> AllowedInterests =
        ["walk", "run", "cycle", "football", "padel", "swim", "yoga", "gym", "hike"];

    /// <summary>5 MB decoded; comfortably above a compressed square profile photo.</summary>
    private const int MaxPhotoBytes = 5 * 1024 * 1024;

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
        var photoUrl = profile.PhotoUpdatedAt is null ? null : await photos.GetReadUrlAsync(PhotoKey(employeeId), cancellationToken);
        return new ProfileResponse(ToDetails(profile), ToSettings(profile), stats, devices, photoUrl);
    }

    public async Task<string?> SavePhotoAsync(Guid employeeId, PhotoUploadRequest request, CancellationToken cancellationToken)
    {
        if (!photos.IsConfigured)
        {
            throw new AppException(StatusCodes.Status503ServiceUnavailable, AppConstants.ErrorCodes.PhotoUnavailable);
        }

        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(request.Base64);
        }
        catch (FormatException)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.PhotoInvalid);
        }

        if (bytes.Length == 0 || bytes.Length > MaxPhotoBytes || !LooksLike(bytes, request.ContentType))
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.PhotoInvalid);
        }

        await photos.PutAsync(PhotoKey(employeeId), bytes, request.ContentType, cancellationToken);
        var profile = await GetOrAddAsync(employeeId, cancellationToken);
        profile.SetPhoto(clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
        return await photos.GetReadUrlAsync(PhotoKey(employeeId), cancellationToken);
    }

    public async Task DeletePhotoAsync(Guid employeeId, CancellationToken cancellationToken)
    {
        var profile = await FindAsync(employeeId, cancellationToken);
        if (profile?.PhotoUpdatedAt is null)
        {
            return;
        }

        await photos.DeleteAsync(PhotoKey(employeeId), cancellationToken);
        profile.ClearPhoto(clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
    }

    private static string PhotoKey(Guid employeeId) => $"profiles/{employeeId}.jpg";

    /// <summary>Checks the file's own magic bytes against the declared type, instead of trusting the client's header.</summary>
    private static bool LooksLike(byte[] bytes, string contentType) => contentType switch
    {
        "image/jpeg" => bytes.Length > 2 && bytes[0] == 0xFF && bytes[1] == 0xD8,
        "image/png" => bytes.Length > 7 && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47,
        _ => false,
    };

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
