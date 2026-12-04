namespace CgbSteps.Api.Features.Departments.Helpers;

public static class DepartmentNames
{
    /// <summary>Two letters for a department badge: initials of the first two words, or the first two letters.</summary>
    public static string Initials(string name)
    {
        var words = name.Split([' ', '-'], StringSplitOptions.RemoveEmptyEntries);
        var shortName = words.Length > 1 ? $"{words[0][0]}{words[1][0]}" : name[..Math.Min(2, name.Length)];
        return shortName.ToUpperInvariant();
    }
}
