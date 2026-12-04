using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Features.Auth.Services;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Auth.Helpers;

/// <summary>
/// Destructive admin actions need a TOTP code entered in this session within the last 5 minutes
/// (POST /auth/admin/step-up). Otherwise 403 with code stepUpRequired.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class StepUpAttribute : Attribute, IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var http = context.HttpContext;
        var db = http.RequestServices.GetRequiredService<AppDbContext>();
        var since = http.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow() - AdminMfaService.StepUpWindow;
        var deviceId = http.User.GetDeviceId();
        var fresh = await db.Devices.AsNoTracking().AnyAsync(d => d.Id == deviceId && d.IsAdminSession && d.StepUpAt >= since, http.RequestAborted);
        if (!fresh)
        {
            throw new AppException(StatusCodes.Status403Forbidden, AdminMfaService.StepUpRequired);
        }

        await next();
    }
}
