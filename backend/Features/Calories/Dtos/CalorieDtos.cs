using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Calories.Entities;

namespace CgbSteps.Api.Features.Calories.Dtos;

public sealed record CalorieEntryDto(string Id, int Kcal, CalorieKind Kind, DateTimeOffset At);

public sealed record CalorieDay(DateOnly Date, int Kcal, int GoalKcal);

public sealed record CalorieSettingsDto(int GoalKcal, bool Reminders);

public sealed record CalorieOverview(DateOnly Date, IReadOnlyList<CalorieEntryDto> Entries, IReadOnlyList<CalorieDay> Week, CalorieSettingsDto Settings, int Streak);

public sealed record AddCaloriesRequest([Range(10, 3_000)] int Kcal, [EnumDataType(typeof(CalorieKind))] CalorieKind Kind);

public sealed record CalorieSettingsPatch([Range(1_000, 5_000)] int? GoalKcal, bool? Reminders);
