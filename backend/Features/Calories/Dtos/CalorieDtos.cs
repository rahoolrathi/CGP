using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Calories.Entities;

namespace CgbSteps.Api.Features.Calories.Dtos;

public sealed record CalorieEntryDto(string Id, int Kcal, CalorieKind Kind, string? Name, DateTimeOffset At);

public sealed record CalorieDay(DateOnly Date, int Kcal, int GoalKcal);

public sealed record CalorieSettingsDto(int GoalKcal, bool Reminders, IReadOnlyList<string> ReminderTimes);

/// <summary>One past (or today's) day with its log, for browsing history.</summary>
public sealed record CalorieDayDetail(DateOnly Date, int Kcal, int GoalKcal, IReadOnlyList<CalorieEntryDto> Entries);

public sealed record CalorieOverview(DateOnly Date, IReadOnlyList<CalorieEntryDto> Entries, IReadOnlyList<CalorieDay> Week, CalorieSettingsDto Settings, int Streak);

public sealed record AddCaloriesRequest(
    [Range(10, 3_000)] int Kcal,
    [EnumDataType(typeof(CalorieKind))] CalorieKind Kind,
    [MaxLength(CalorieEntry.MaxNameLength)] string? Name = null);

/// <summary>Replaces an entry's amount, type and name (a missing name clears it).</summary>
public sealed record EditCaloriesRequest(
    [Range(10, 3_000)] int Kcal,
    [EnumDataType(typeof(CalorieKind))] CalorieKind Kind,
    [MaxLength(CalorieEntry.MaxNameLength)] string? Name = null);

/// <summary>ReminderTimes: up to 8 "HH:mm" times (Qatar), on 5-minute steps; replaces the list.</summary>
public sealed record CalorieSettingsPatch(
    [Range(1_000, 5_000)] int? GoalKcal,
    bool? Reminders,
    [MaxLength(8)] IReadOnlyList<string>? ReminderTimes = null);
