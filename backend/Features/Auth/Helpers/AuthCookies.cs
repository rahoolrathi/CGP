using CgbSteps.Api.Features.Auth.Dtos;

namespace CgbSteps.Api.Features.Auth.Helpers;

/// <summary>Admin web keeps its tokens in httpOnly cookies, never in browser storage.</summary>
public static class AuthCookies
{
    public const string Access = "cgb_admin_at";
    public const string Refresh = "cgb_admin_rt";
    private const string RefreshPath = "/api/v1/auth/admin";

    public static void Set(HttpResponse response, SignInResponse session, DateTimeOffset now)
    {
        response.Cookies.Append(Access, session.AccessToken, Options("/", now.AddSeconds(session.ExpiresIn)));
        response.Cookies.Append(Refresh, session.RefreshToken, Options(RefreshPath, null));
    }

    public static void Clear(HttpResponse response)
    {
        response.Cookies.Delete(Access, Options("/", null));
        response.Cookies.Delete(Refresh, Options(RefreshPath, null));
    }

    private static CookieOptions Options(string path, DateTimeOffset? expires) => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = path,
        Expires = expires,
        IsEssential = true,
    };
}
