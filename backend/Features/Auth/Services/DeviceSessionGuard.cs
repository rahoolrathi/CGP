using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>
/// Rejects access tokens whose device was signed out (from another phone, a password change or reuse detection),
/// so "Sign out this device" takes effect within seconds instead of when the 15-minute token expires.
/// Lookups are cached briefly per device to keep the hot path off the database.
/// </summary>
public sealed class DeviceSessionGuard(IServiceScopeFactory scopes, IMemoryCache cache)
{
    private static readonly TimeSpan CacheFor = TimeSpan.FromSeconds(30);

    public async Task ValidateAsync(TokenValidatedContext context)
    {
        if (!Guid.TryParse(context.Principal?.FindFirst(AuthClaims.Device)?.Value, out var deviceId))
        {
            context.Fail("Token has no device.");
            return;
        }

        if (!await IsActiveAsync(deviceId, context.HttpContext.RequestAborted))
        {
            context.Fail("Device was signed out.");
        }
    }

    /// <summary>Call after signing a device out so this instance stops accepting its token at once.</summary>
    public void Forget(Guid deviceId) => cache.Remove(Key(deviceId));

    private async Task<bool> IsActiveAsync(Guid deviceId, CancellationToken cancellationToken)
    {
        if (cache.TryGetValue(Key(deviceId), out bool active))
        {
            return active;
        }

        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        active = await db.Devices.AsNoTracking().AnyAsync(d => d.Id == deviceId && d.RevokedAt == null, cancellationToken);
        cache.Set(Key(deviceId), active, CacheFor);
        return active;
    }

    private static string Key(Guid deviceId) => "device-active:" + deviceId.ToString("N");
}
