using System.Security.Claims;

namespace CgbSteps.Api.Features.Auth.Helpers;

public static class AuthClaims
{
    public const string Subject = "sub";
    public const string Role = "role";
    public const string Device = "did";
    public const string Department = "dept";

    /// <summary>The signed-in employee's id (Employee.Id).</summary>
    public static Guid GetEmployeeId(this ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(Subject)!);

    public static Guid GetDeviceId(this ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(Device)!);
}
