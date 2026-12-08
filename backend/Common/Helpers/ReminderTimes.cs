using System.Globalization;
using CgbSteps.Api.Common.Exceptions;

namespace CgbSteps.Api.Common.Helpers;

/// <summary>
/// Reminder times of day in Asia/Qatar, stored as minutes after midnight and sent as "HH:mm".
/// The phone schedules the reminders itself, so they still arrive offline.
/// </summary>
public static class ReminderTimes
{
    public const int Max = 8;
    public const int StepMinutes = 5;

    public static IReadOnlyList<string> Format(IEnumerable<int> minutes) =>
        minutes.Order().Select(m => $"{m / 60:00}:{m % 60:00}").ToList();

    /// <summary>Sorted, distinct minutes after midnight. Throws 400 on a bad time.</summary>
    public static int[] Parse(IReadOnlyList<string> times)
    {
        if (times.Count > Max)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var minutes = new SortedSet<int>();
        foreach (var time in times)
        {
            if (!TimeOnly.TryParseExact(time, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var at)
                || at.Minute % StepMinutes != 0
                || !minutes.Add(at.Hour * 60 + at.Minute))
            {
                throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
            }
        }

        return [.. minutes];
    }
}
