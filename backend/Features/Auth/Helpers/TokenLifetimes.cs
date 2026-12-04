namespace CgbSteps.Api.Features.Auth.Helpers;

public static class TokenLifetimes
{
    public static readonly TimeSpan Access = TimeSpan.FromMinutes(15);

    /// <summary>Mobile refresh tokens; each refresh starts a new period.</summary>
    public static readonly TimeSpan Mobile = TimeSpan.FromDays(30);

    /// <summary>Admin sessions end this long after sign-in, however active.</summary>
    public static readonly TimeSpan AdminSession = TimeSpan.FromHours(8);
}
