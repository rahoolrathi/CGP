using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Kudos.Dtos;
using CgbSteps.Api.Features.Kudos.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Kudos.Services;

/// <summary>Admin takedown and reports. Coins already moved stay where they are.</summary>
public sealed class KudosModerationService(AppDbContext db, KudosViews views, IRealtime realtime, TimeProvider clock)
{
    private const int PageSize = 50;

    /// <param name="status">all, hidden or reported.</param>
    public async Task<Page<AdminKudosItem>> ListAsync(string status, string? cursor, CancellationToken cancellationToken)
    {
        var posts = db.Set<KudosPost>().AsNoTracking();
        posts = status switch
        {
            "hidden" => posts.Where(p => p.HiddenAt != null),
            "reported" => posts.Where(p => db.Set<KudosReport>().Any(r => r.PostId == p.Id && r.ResolvedAt == null)),
            _ => posts,
        };
        if (long.TryParse(cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var after))
        {
            posts = posts.Where(p => p.Seq < after);
        }

        var page = await posts.OrderByDescending(p => p.Seq).Take(PageSize + 1).ToListAsync(cancellationToken);
        var shown = page.Take(PageSize).ToList();
        var ids = shown.Select(p => p.Id).ToList();
        var recipients = await db.Set<KudosRecipient>().AsNoTracking().Where(r => ids.Contains(r.PostId)).OrderBy(r => r.Position).ToListAsync(cancellationToken);
        var reports = await db.Set<KudosReport>().Where(r => ids.Contains(r.PostId) && r.ResolvedAt == null)
            .GroupBy(r => r.PostId).Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);
        var people = await views.ColleaguesAsync(shown.Select(p => p.AuthorId).Concat(recipients.Select(r => r.EmployeeId)), cancellationToken);

        var items = shown.Select(p =>
        {
            var mine = recipients.Where(r => r.PostId == p.Id).ToList();
            return new AdminKudosItem(
                p.Id.ToString(), people[p.AuthorId], [.. mine.Select(r => people[r.EmployeeId])], JsonNamingPolicyCamel(p.Value.ToString()), p.Message,
                mine.Sum(r => r.FromKudos + r.FromGifts), p.CreatedAt, p.HiddenAt, p.HiddenReason, reports.GetValueOrDefault(p.Id));
        }).ToList();
        return new Page<AdminKudosItem>(items, page.Count > PageSize ? shown[^1].Seq.ToString(CultureInfo.InvariantCulture) : null);
    }

    public async Task HideAsync(Guid id, string reason, CancellationToken cancellationToken)
    {
        var post = await FindAsync(id, cancellationToken);
        post.Hide(reason.Trim(), clock.GetUtcNow());
        await ResolveReportsAsync(id, null, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        await realtime.SendToAllAsync(KudosService.UpdatedEvent, new { id = id.ToString(), hidden = true }, cancellationToken);
    }

    public async Task RestoreAsync(Guid id, CancellationToken cancellationToken)
    {
        var post = await FindAsync(id, cancellationToken);
        post.Restore();
        await db.SaveChangesAsync(cancellationToken);
        await realtime.SendToAllAsync(KudosService.UpdatedEvent, new { id = id.ToString() }, cancellationToken);
    }

    public async Task HideCommentAsync(Guid id, Guid commentId, CancellationToken cancellationToken)
    {
        var comment = await db.Set<KudosComment>().FirstOrDefaultAsync(c => c.Id == commentId && c.PostId == id, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        comment.HiddenAt ??= clock.GetUtcNow();
        await ResolveReportsAsync(id, commentId, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        await realtime.SendToAllAsync(KudosService.UpdatedEvent, new { id = id.ToString() }, cancellationToken);
    }

    public async Task<Page<AdminKudosReport>> ReportsAsync(bool open, string? cursor, CancellationToken cancellationToken)
    {
        var rows = from r in db.Set<KudosReport>().AsNoTracking()
                   where !open || r.ResolvedAt == null
                   join p in db.Set<KudosPost>() on r.PostId equals p.Id
                   select new { Report = r, p.Message, CommentText = db.Set<KudosComment>().Where(c => c.Id == r.CommentId).Select(c => c.Text).FirstOrDefault() };
        var offset = int.TryParse(cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var o) ? o : 0;
        var page = await rows.OrderByDescending(x => x.Report.CreatedAt).Skip(offset).Take(PageSize + 1).ToListAsync(cancellationToken);
        var shown = page.Take(PageSize).ToList();
        var people = await views.ColleaguesAsync(shown.Select(x => x.Report.ReporterId), cancellationToken);
        var items = shown.Select(x => new AdminKudosReport(
            x.Report.Id.ToString(), x.Report.PostId.ToString(), x.Report.CommentId?.ToString(), x.CommentText, x.Message,
            people[x.Report.ReporterId], x.Report.Reason, x.Report.CreatedAt, x.Report.ResolvedAt)).ToList();
        return new Page<AdminKudosReport>(items, page.Count > PageSize ? (offset + PageSize).ToString(CultureInfo.InvariantCulture) : null);
    }

    /// <summary>Dismisses a report without taking anything down.</summary>
    public async Task ResolveReportAsync(Guid reportId, CancellationToken cancellationToken)
    {
        var report = await db.Set<KudosReport>().FirstOrDefaultAsync(r => r.Id == reportId, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        report.ResolvedAt ??= clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task ResolveReportsAsync(Guid postId, Guid? commentId, CancellationToken cancellationToken)
    {
        var open = await db.Set<KudosReport>()
            .Where(r => r.PostId == postId && r.ResolvedAt == null && (commentId == null || r.CommentId == commentId))
            .ToListAsync(cancellationToken);
        var now = clock.GetUtcNow();
        open.ForEach(r => r.ResolvedAt = now);
    }

    private async Task<KudosPost> FindAsync(Guid id, CancellationToken cancellationToken) =>
        await db.Set<KudosPost>().FirstOrDefaultAsync(p => p.Id == id, cancellationToken)
        ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);

    private static string JsonNamingPolicyCamel(string value) => System.Text.Json.JsonNamingPolicy.CamelCase.ConvertName(value);
}
