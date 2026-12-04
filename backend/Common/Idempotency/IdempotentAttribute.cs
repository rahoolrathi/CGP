using System.Text.Json;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CgbSteps.Api.Common.Idempotency;

/// <summary>
/// Honours the Idempotency-Key header: the first successful answer is saved per employee and key,
/// and a retry with the same key gets that answer again instead of doing the work twice.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class IdempotentAttribute : Attribute, IAsyncActionFilter
{
    public const string Header = "Idempotency-Key";
    public const int MaxKeyLength = 100;

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var http = context.HttpContext;
        var key = http.Request.Headers[Header].ToString();
        if (key.Length == 0 || key.Length > MaxKeyLength || http.User.Identity?.IsAuthenticated != true)
        {
            await next();
            return;
        }

        var services = http.RequestServices;
        var db = services.GetRequiredService<AppDbContext>();
        var employeeId = http.User.GetEmployeeId();
        var path = $"{http.Request.Method} {http.Request.Path}";

        var saved = await db.Set<IdempotencyRecord>().AsNoTracking()
            .FirstOrDefaultAsync(r => r.EmployeeId == employeeId && r.Key == key, http.RequestAborted);
        if (saved is not null)
        {
            context.Result = saved.Path == path
                ? new ContentResult { StatusCode = saved.StatusCode, Content = saved.ResponseJson, ContentType = "application/json" }
                : new ConflictResult();
            return;
        }

        var executed = await next();
        if (executed.Exception is null && executed.Result is ObjectResult { Value: { } value } result
            && (result.StatusCode ?? StatusCodes.Status200OK) is >= 200 and < 300)
        {
            var json = JsonSerializer.Serialize(value, services.GetRequiredService<IOptions<JsonOptions>>().Value.JsonSerializerOptions);
            db.ChangeTracker.Clear();
            db.Add(IdempotencyRecord.Create(
                employeeId, key, path, result.StatusCode ?? StatusCodes.Status200OK, json, services.GetRequiredService<TimeProvider>().GetUtcNow()));
            await db.SaveChangesAsync(http.RequestAborted);
        }
    }
}
