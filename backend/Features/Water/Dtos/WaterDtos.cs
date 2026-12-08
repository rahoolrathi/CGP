using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Water.Dtos;

public sealed record WaterEntryDto(string Id, int Ml, DateTimeOffset At);

public sealed record WaterDay(DateOnly Date, int Ml, int GoalMl);

public sealed record WaterSettingsDto(int GoalMl, bool Reminders, IReadOnlyList<string> ReminderTimes);

/// <summary>One past (or today's) day with its log, for browsing history.</summary>
public sealed record WaterDayDetail(DateOnly Date, int Ml, int GoalMl, IReadOnlyList<WaterEntryDto> Entries);

public sealed record WaterOverview(DateOnly Date, IReadOnlyList<WaterEntryDto> Entries, IReadOnlyList<WaterDay> Week, WaterSettingsDto Settings, int Streak);

public sealed record AddWaterRequest([Range(50, 1_500)] int Ml);

public sealed record EditWaterRequest([Range(50, 1_500)] int Ml);

/// <summary>ReminderTimes: up to 8 "HH:mm" times (Qatar), on 5-minute steps; replaces the list.</summary>
public sealed record WaterSettingsPatch(
    [Range(1_000, 5_000)] int? GoalMl,
    bool? Reminders,
    [MaxLength(8)] IReadOnlyList<string>? ReminderTimes = null);
