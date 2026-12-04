namespace CgbSteps.Api.Features.Auth.Helpers;

public static class AuthPolicies
{
    public const string Admin = "Admin";

    /// <summary>The employee in the {employeeId} route value, or an admin.</summary>
    public const string SelfOrAdmin = "SelfOrAdmin";

    public const string AuthRateLimit = "auth";
}
