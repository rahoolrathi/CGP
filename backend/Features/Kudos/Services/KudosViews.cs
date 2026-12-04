using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Kudos.Dtos;
using CgbSteps.Api.Features.Kudos.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Kudos.Services;

/// <summary>Builds post views for a page of posts with a fixed number of queries.</summary>
public sealed class KudosViews(AppDbContext db)
{
    public async Task<List<KudosPostDto>> BuildAsync(IReadOnlyList<KudosPost> posts, Guid me, CancellationToken cancellationToken)
    {
        if (posts.Count == 0)
        {
            return [];
        }

        var ids = posts.Select(p => p.Id).ToList();
        var recipients = await db.Set<KudosRecipient>().AsNoTracking().Where(r => ids.Contains(r.PostId)).OrderBy(r => r.Position).ToListAsync(cancellationToken);
        var events = await db.Set<KudosCoinEvent>().AsNoTracking().Where(e => ids.Contains(e.PostId)).OrderBy(e => e.Id).ToListAsync(cancellationToken);
        var comments = await db.Set<KudosComment>().AsNoTracking().Where(c => ids.Contains(c.PostId) && c.HiddenAt == null).OrderBy(c => c.Id).ToListAsync(cancellationToken);
        var reactions = await db.Set<KudosReaction>().AsNoTracking()
            .Where(r => ids.Contains(r.PostId))
            .GroupBy(r => new { r.PostId, r.CommentId, r.Emoji })
            .Select(g => new ReactionRow
            {
                PostId = g.Key.PostId,
                CommentId = g.Key.CommentId,
                Emoji = g.Key.Emoji,
                Count = g.Count(),
                Mine = g.Count(r => r.EmployeeId == me) > 0,
                First = g.Min(r => r.CreatedAt),
            })
            .ToListAsync(cancellationToken);

        var people = await ColleaguesAsync(
            posts.Select(p => p.AuthorId).Concat(recipients.Select(r => r.EmployeeId)).Concat(events.Select(e => e.GiverId)).Concat(comments.Select(c => c.AuthorId)),
            cancellationToken);

        List<ReactionSummary> Summaries(Guid postId, Guid? commentId) =>
            [.. reactions.Where(r => r.PostId == postId && r.CommentId == commentId).OrderBy(r => r.First).Select(r => new ReactionSummary(r.Emoji, r.Count, r.Mine))];

        return [.. posts.Select(p =>
        {
            var mine = recipients.Where(r => r.PostId == p.Id).ToList();
            return new KudosPostDto(
                p.Id.ToString(),
                people[p.AuthorId],
                [.. mine.Select(r => people[r.EmployeeId])],
                p.Value,
                p.Message,
                p.Sticker,
                mine.Sum(r => r.FromKudos + r.FromGifts),
                p.EqualSplit ? "equal" : "custom",
                [.. mine.Select(r => new CoinShare(r.EmployeeId.ToString(), r.FromKudos, r.FromGifts))],
                [.. events.Where(e => e.PostId == p.Id).Select(e => new CoinEvent(
                    e.Id.ToString(), people[e.GiverId], e.IsGift ? "gift" : "kudos", e.Coins,
                    e.RecipientIds?.Select(id => id.ToString()).ToList(), e.CreatedAt))],
                p.CreatedAt,
                Summaries(p.Id, null),
                [.. comments.Where(c => c.PostId == p.Id).Select(c => new KudosCommentDto(c.Id.ToString(), people[c.AuthorId], c.Text, c.CreatedAt, Summaries(p.Id, c.Id)))]);
        })];
    }

    public async Task<Dictionary<Guid, Colleague>> ColleaguesAsync(IEnumerable<Guid> employeeIds, CancellationToken cancellationToken)
    {
        var ids = employeeIds.Distinct().ToList();
        return await db.Employees.AsNoTracking()
            .Where(e => ids.Contains(e.Id))
            .Select(e => new { e.Id, e.FullName, e.DepartmentId, Department = e.Department.Name })
            .ToDictionaryAsync(e => e.Id, e => new Colleague(e.Id.ToString(), e.FullName, e.DepartmentId.ToString(), e.Department), cancellationToken);
    }

    private sealed class ReactionRow
    {
        public required Guid PostId { get; init; }

        public required Guid? CommentId { get; init; }

        public required string Emoji { get; init; }

        public required int Count { get; init; }

        public required bool Mine { get; init; }

        public required DateTimeOffset First { get; init; }
    }
}
