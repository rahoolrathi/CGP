using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Profile.Dtos;

public sealed record ProfileDetailsDto(
    [RegularExpression("^(QA|PK|IN|EG|JO|PH|GB|OT)$")] string? Nationality,
    DateOnly? DateOfBirth,
    [RegularExpression("^(male|female)$")] string? Gender,
    [Range(120, 220)] int? HeightCm,
    [Range(35, 200)] double? WeightKg,
    [RegularExpression("^(low|light|active|very)$")] string? Activity,
    [Required, MaxLength(9)] IReadOnlyList<string> Interests);

public sealed record ProfileSettingsDto(int DailyGoal, bool HideSteps);

public sealed record ProfileSettingsPatch(
    [Range(2_000, 30_000)] int? DailyGoal,
    bool? HideSteps);

public sealed record ProfileStats(long TotalSteps, int BestStreak, int? Rank);

public sealed record ProfileDevice(string Id, string Name, DateTimeOffset LastActiveAt, bool Current);

public sealed record ProfileResponse(ProfileDetailsDto Details, ProfileSettingsDto Settings, ProfileStats Stats, IReadOnlyList<ProfileDevice> Devices);
