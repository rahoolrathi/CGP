using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.AspNetCore.Mvc.Filters;

namespace CgbSteps.Api.Common.Audit;

/// <summary>Writes an audit_log row when the admin action succeeds.</summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class AuditedAttribute(string action) : Attribute, IAsyncActionFilter
{
    public string Action { get; } = action;

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var executed = await next();
        var http = context.HttpContext;
        if (executed.Exception is not null || http.Response.StatusCode >= 400 || http.User.Identity?.IsAuthenticated != true)
        {
            return;
        }

        var target = context.RouteData.Values.TryGetValue("id", out var id) ? id?.ToString() : null;
        var db = http.RequestServices.GetRequiredService<AppDbContext>();
        db.ChangeTracker.Clear();
        db.Add(AuditEntry.Create(http.User.GetEmployeeId(), Action, target, http.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow()));
        await db.SaveChangesAsync(http.RequestAborted);
    }
}
