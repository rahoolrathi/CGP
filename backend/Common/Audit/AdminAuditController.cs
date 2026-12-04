using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Auth.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Common.Audit;

public sealed record AuditEntryResponse(string Id, string Action, string? Target, string ActorEmployeeId, string ActorName, DateTimeOffset OccurredAt);

public sealed record AuditPage(IReadOnlyList<AuditEntryResponse> Items, string? NextCursor);

[ApiController]
[Route("api/v1/admin/audit")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class AdminAuditController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<AuditPage> List([FromQuery] string? cursor, CancellationToken cancellationToken)
    {
        const int limit = 50;
        var query = db.Set<AuditEntry>().AsNoTracking();
        if (long.TryParse(cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var before))
        {
            query = query.Where(a => a.Seq < before);
        }

        var rows = await query
            .OrderByDescending(a => a.Seq)
            .Take(limit + 1)
            .Join(db.Employees, a => a.ActorEmployeeId, e => e.Id, (a, e) => new { a, e.EmployeeId, e.FullName })
            .ToListAsync(cancellationToken);
        rows = [.. rows.OrderByDescending(r => r.a.Seq)];

        return new AuditPage(
            [.. rows.Take(limit).Select(r => new AuditEntryResponse(r.a.Id.ToString(), r.a.Action, r.a.Target, r.EmployeeId, r.FullName, r.a.OccurredAt))],
            rows.Count > limit ? rows[limit - 1].a.Seq.ToString(CultureInfo.InvariantCulture) : null);
    }
}
