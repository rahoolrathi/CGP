namespace CgbSteps.Api.Features.Auth.Helpers;

public static class DeviceName
{
    public const string Header = "X-Device-Name";
    public const string AdminWeb = "Admin web";
    private const string Unknown = "Unknown device";

    public static string From(HttpRequest request)
    {
        var name = request.Headers[Header].ToString().Trim();
        name = new string([.. name.Where(c => !char.IsControl(c))]);
        return name.Length == 0 ? Unknown : name[..Math.Min(name.Length, Entities.Device.NameMaxLength)];
    }
}
