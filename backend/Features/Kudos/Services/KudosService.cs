using CgbSteps.Api.Features.Auth.Entities;
using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Jobs;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Coins.Interfaces;
using CgbSteps.Api.Features.Kudos.Dtos;
using CgbSteps.Api.Features.Kudos.Entities;
using CgbSteps.Api.Features.Kudos.Helpers;
using CgbSteps.Api.Features.Notifications.Entities;
using CgbSteps.Api.Features.Notifications.Services;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace CgbSteps.Api.Features.Kudos.Services;

/// <summary>
/// The kudos wall. Coins move only through the ledger, in the same transaction as the post or
/// gift, with the daily gift cap checked under the giver's lock.
/// </summary>
public sealed class KudosService(
    AppDbContext db,
    KudosViews views,
    ICoinLedger ledger,
    NotificationService notifications,
    IRealtime realtime,
    ActivitySignal signal,
    KudosTextFilter textFilter,
    TimeProvider clock)
{
    public const string CreatedEvent = "kudos.created";
    public const string UpdatedEvent = "kudos.updated";
    public const int MaxRecipients = 10;
    public const int MaxMessageLength = 280;
    public const int MaxCommentLength = 500;
    public const int MaxReactionsPerPerson = 20;
    private const int PageSize = 20;
    private const int ReactorPageSize = 30;
    private const int DirectoryLimit = 5000;

    public async Task<KudosWallet> WalletAsync(Guid me, CancellationToken cancellationToken)
    {
        var settings = await ledger.SettingsAsync(cancellationToken);
        return new KudosWallet(await ledger.BalanceAsync(me, cancellationToken), settings.DailyGiftCap, await GivenTodayAsync(me, cancellationToken));
    }

    /// <summary>
    /// Test departments and their people are hidden from colleagues. Admins, and people in a
    /// test department themselves, see everything.
    /// </summary>
    private async Task<bool> SeesHiddenAsync(Guid me, CancellationToken cancellationToken) =>
        await db.Employees.AsNoTracking().AnyAsync(
            e => e.Id == me && (e.Department.IsHidden || db.Accounts.Any(a => a.EmployeeId == me && a.Role == AccountRole.Admin)),
            cancellationToken);

    public async Task<Dtos.Directory> DirectoryAsync(Guid me, CancellationToken cancellationToken)
    {
        var all = await SeesHiddenAsync(me, cancellationToken);
        var departments = await db.Departments.AsNoTracking().Where(d => all || !d.IsHidden).OrderBy(d => d.Name)
            .Select(d => new DirectoryDepartment(d.Id.ToString(), d.Name)).ToListAsync(cancellationToken);
        var colleagues = await db.Employees.AsNoTracking()
            .Where(e => e.Id != me && db.Accounts.Any(a => a.EmployeeId == e.Id) && (all || !e.Department.IsHidden))
            .OrderBy(e => e.FullName)
            .Take(DirectoryLimit)
            .Select(e => new Colleague(e.Id.ToString(), e.FullName, e.DepartmentId.ToString(), e.Department.Name))
            .ToListAsync(cancellationToken);
        return new Dtos.Directory(departments, colleagues);
    }

    public async Task<Page<KudosPostDto>> FeedAsync(Guid me, string filter, string? cursor, CancellationToken cancellationToken)
    {
        var posts = db.Set<KudosPost>().AsNoTracking().Where(p => p.HiddenAt == null);
        if (!await SeesHiddenAsync(me, cancellationToken))
        {
            // Leave out posts by or to people in a test department.
            posts = posts.Where(p =>
                !db.Employees.Any(e => e.Id == p.AuthorId && e.Department.IsHidden)
                && !db.Set<KudosRecipient>().Any(r => r.PostId == p.Id && db.Employees.Any(e => e.Id == r.EmployeeId && e.Department.IsHidden)));
        }

        if (filter == "forMe")
        {
            posts = posts.Where(p => db.Set<KudosRecipient>().Any(r => r.PostId == p.Id && r.EmployeeId == me));
        }
        else if (filter == "department")
        {
            var department = await db.Employees.Where(e => e.Id == me).Select(e => e.DepartmentId).FirstAsync(cancellationToken);
            posts = posts.Where(p =>
                db.Employees.Any(e => e.Id == p.AuthorId && e.DepartmentId == department)
                || db.Set<KudosRecipient>().Any(r => r.PostId == p.Id && db.Employees.Any(e => e.Id == r.EmployeeId && e.DepartmentId == department)));
        }

        if (long.TryParse(cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var after))
        {
            posts = posts.Where(p => p.Seq < after);
        }

        var page = await posts.OrderByDescending(p => p.Seq).Take(PageSize + 1).ToListAsync(cancellationToken);
        var items = await views.BuildAsync(page.Take(PageSize).ToList(), me, cancellationToken);
        return new Page<KudosPostDto>(items, page.Count > PageSize ? page[PageSize - 1].Seq.ToString(CultureInfo.InvariantCulture) : null);
    }

    public async Task<KudosPostDto> GetAsync(Guid me, Guid id, CancellationToken cancellationToken) =>
        (await views.BuildAsync([await FindAsync(id, cancellationToken)], me, cancellationToken))[0];

    public async Task<KudosPostDto> CreateAsync(Guid me, NewKudos input, CancellationToken cancellationToken)
    {
        var recipientIds = input.RecipientIds.Distinct().ToList();
        if (recipientIds.Count == 0)
        {
            throw Invalid();
        }

        if (recipientIds.Count > MaxRecipients)
        {
            throw AppException.BadRequest(KudosErrors.TooManyRecipients);
        }

        if (recipientIds.Contains(me))
        {
            throw AppException.BadRequest(KudosErrors.SelfGift);
        }

        var message = CheckText(input.Message, MaxMessageLength);
        var known = await db.Accounts.CountAsync(a => recipientIds.Contains(a.EmployeeId), cancellationToken);
        var allocations = input.Allocations ?? [];
        if (known != recipientIds.Count || allocations.Any(a => !recipientIds.Contains(a.ColleagueId)) || allocations.GroupBy(a => a.ColleagueId).Any(g => g.Count() > 1))
        {
            throw Invalid();
        }

        var coins = recipientIds.Select(id => allocations.FirstOrDefault(a => a.ColleagueId == id)?.Coins ?? 0).ToList();
        var settings = await ledger.SettingsAsync(cancellationToken);
        if (coins.Count(c => c > 0) > settings.MaxGiftRecipients)
        {
            throw AppException.BadRequest(KudosErrors.TooManyRecipients);
        }

        var total = coins.Sum();
        // Names go on the wallet rows: "Kudos from Sara" for each recipient, "Gift to Omar" for the giver.
        var people = await views.ColleaguesAsync([me, .. recipientIds], cancellationToken);
        var givenTo = recipientIds.Count == 1 ? Subject(people[recipientIds[0]].FullName) : null;
        var post = KudosPost.Create(me, input.Value, message, input.Sticker, coins.All(c => c == coins[0]), clock.GetUtcNow());
        await ledger.RunAsync(
            async ct =>
            {
                await ledger.LockAsync([me], ct);
                await CheckCapAsync(me, total, settings.DailyGiftCap, ct);
                db.Add(post);
                for (var i = 0; i < recipientIds.Count; i++)
                {
                    db.Add(new KudosRecipient { PostId = post.Id, EmployeeId = recipientIds[i], Position = i, FromKudos = coins[i] });
                }

                if (total > 0)
                {
                    db.Add(new KudosCoinEvent { PostId = post.Id, GiverId = me, Coins = total, CreatedAt = post.CreatedAt });
                    await db.SaveChangesAsync(ct);
                    var reference = $"kudos:{post.Id}";
                    await ledger.PostAsync(me, new CoinPosting(CoinEntryKind.KudosGiven, -total, reference, givenTo), ct);
                    for (var i = 0; i < recipientIds.Count; i++)
                    {
                        if (coins[i] > 0)
                        {
                            await ledger.PostAsync(recipientIds[i], new CoinPosting(CoinEntryKind.KudosReceived, coins[i], reference, Subject(people[me].FullName)), ct);
                        }
                    }
                }

                return true;
            },
            cancellationToken);

        var author = people[me];
        // Batched by coin amount (usually one group): one query and one save, not one per person.
        foreach (var group in recipientIds.Select((id, i) => (id, coins: coins[i])).GroupBy(r => r.coins))
        {
            await notifications.NotifyAsync([.. group.Select(r => r.id)], NotificationType.Kudos, new { name = author.FullName }, Extras(author, post.Id, group.Key), cancellationToken);
        }

        await realtime.SendToAllAsync(CreatedEvent, new { id = post.Id.ToString() }, cancellationToken);
        signal.Notify(me);
        return await GetAsync(me, post.Id, cancellationToken);
    }

    /// <summary>Splits the amount equally; only what divides evenly moves.</summary>
    public async Task<KudosPostDto> GiftAsync(Guid me, Guid postId, GiftRequest request, CancellationToken cancellationToken)
    {
        var post = await FindAsync(postId, cancellationToken);
        var everyone = await db.Set<KudosRecipient>().Where(r => r.PostId == postId).Select(r => r.EmployeeId).ToListAsync(cancellationToken);
        if (everyone.Contains(me))
        {
            throw AppException.BadRequest(KudosErrors.SelfGift);
        }

        var targets = request.RecipientIds?.Distinct().ToList() ?? everyone;
        if (targets.Count == 0 || targets.Any(t => !everyone.Contains(t)))
        {
            throw Invalid();
        }

        var settings = await ledger.SettingsAsync(cancellationToken);
        if (targets.Count > settings.MaxGiftRecipients)
        {
            throw AppException.BadRequest(KudosErrors.TooManyRecipients);
        }

        var each = request.Amount / targets.Count;
        var moved = each * targets.Count;
        if (each == 0)
        {
            throw Invalid();
        }

        var giftPeople = await views.ColleaguesAsync([me, .. targets], cancellationToken);
        var giftedTo = targets.Count == 1 ? Subject(giftPeople[targets[0]].FullName) : null;
        var giftEvent = new KudosCoinEvent
        {
            PostId = post.Id,
            GiverId = me,
            IsGift = true,
            Coins = moved,
            RecipientIds = request.RecipientIds is null ? null : targets,
            CreatedAt = clock.GetUtcNow(),
        };
        await ledger.RunAsync(
            async ct =>
            {
                await ledger.LockAsync([me], ct);
                await CheckCapAsync(me, moved, settings.DailyGiftCap, ct);
                db.Add(giftEvent);
                await db.SaveChangesAsync(ct);
                await db.Set<KudosRecipient>().Where(r => r.PostId == postId && targets.Contains(r.EmployeeId))
                    .ExecuteUpdateAsync(s => s.SetProperty(r => r.FromGifts, r => r.FromGifts + each), ct);
                var reference = $"gift:{giftEvent.Id}";
                await ledger.PostAsync(me, new CoinPosting(CoinEntryKind.KudosGiven, -moved, reference, giftedTo), ct);
                foreach (var target in targets)
                {
                    await ledger.PostAsync(target, new CoinPosting(CoinEntryKind.KudosReceived, each, reference, Subject(giftPeople[me].FullName)), ct);
                }

                return true;
            },
            cancellationToken);

        var giver = giftPeople[me];
        // One batch (one query and one save) instead of a round trip per person.
        await notifications.NotifyAsync([.. targets], NotificationType.Kudos, new { name = giver.FullName }, Extras(giver, postId, each), cancellationToken);

        await PushUpdatedAsync(postId, cancellationToken);
        signal.Notify(me);
        return await GetAsync(me, postId, cancellationToken);
    }

    public async Task SetReactionAsync(Guid me, Guid postId, Guid? commentId, string emoji, bool on, CancellationToken cancellationToken)
    {
        var post = await FindAsync(postId, cancellationToken);
        if (!KudosText.IsEmoji(emoji)
            || (commentId is not null && !await db.Set<KudosComment>().AnyAsync(c => c.Id == commentId && c.PostId == postId && c.HiddenAt == null, cancellationToken)))
        {
            throw Invalid();
        }

        var mine = db.Set<KudosReaction>().Where(r => r.PostId == postId && r.CommentId == commentId && r.EmployeeId == me);
        var existing = await mine.FirstOrDefaultAsync(r => r.Emoji == emoji, cancellationToken);
        if (on == (existing is not null))
        {
            return;
        }

        if (!on)
        {
            db.Remove(existing!);
            await db.SaveChangesAsync(cancellationToken);
            await PushUpdatedAsync(postId, cancellationToken);
            return;
        }

        if (await mine.CountAsync(cancellationToken) >= MaxReactionsPerPerson)
        {
            throw Invalid();
        }

        var first = commentId is null && !await db.Set<KudosReaction>().AnyAsync(r => r.PostId == postId && r.CommentId == null && r.EmployeeId == me, cancellationToken);
        db.Add(new KudosReaction { PostId = postId, CommentId = commentId, EmployeeId = me, Emoji = emoji, CreatedAt = clock.GetUtcNow() });
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return;
        }

        if (first && post.AuthorId != me)
        {
            var reactor = (await views.ColleaguesAsync([me], cancellationToken))[me];
            await notifications.NotifyAsync(post.AuthorId, NotificationType.KudosReaction, new { name = reactor.FullName }, Extras(reactor, postId, null), cancellationToken);
        }

        await PushUpdatedAsync(postId, cancellationToken);
    }

    public async Task<Page<Reactor>> ReactorsAsync(Guid me, Guid postId, string? emoji, string? cursor, CancellationToken cancellationToken)
    {
        await FindAsync(postId, cancellationToken);
        var rows = await db.Set<KudosReaction>().AsNoTracking()
            .Where(r => r.PostId == postId && r.CommentId == null && (emoji == null || r.Emoji == emoji))
            .OrderBy(r => r.CreatedAt)
            .Select(r => new { r.EmployeeId, r.Emoji })
            .ToListAsync(cancellationToken);
        var byPerson = rows.GroupBy(r => r.EmployeeId)
            .OrderBy(g => g.Key == me ? 0 : 1)
            .ToList();
        var offset = int.TryParse(cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var o) ? o : 0;
        var page = byPerson.Skip(offset).Take(ReactorPageSize).ToList();
        var people = await views.ColleaguesAsync(page.Select(g => g.Key), cancellationToken);
        var next = offset + ReactorPageSize < byPerson.Count ? (offset + ReactorPageSize).ToString(CultureInfo.InvariantCulture) : null;
        return new Page<Reactor>([.. page.Where(g => people.ContainsKey(g.Key)).Select(g => new Reactor(people[g.Key], [.. g.Select(r => r.Emoji)]))], next);
    }

    public async Task<KudosCommentDto> CommentAsync(Guid me, Guid postId, string text, CancellationToken cancellationToken)
    {
        await FindAsync(postId, cancellationToken);
        var comment = new KudosComment { PostId = postId, AuthorId = me, Text = CheckText(text, MaxCommentLength), CreatedAt = clock.GetUtcNow() };
        db.Add(comment);
        await db.SaveChangesAsync(cancellationToken);
        await PushUpdatedAsync(postId, cancellationToken);
        var author = (await views.ColleaguesAsync([me], cancellationToken))[me];
        return new KudosCommentDto(comment.Id.ToString(), author, comment.Text, comment.CreatedAt, []);
    }

    /// <summary>Reporting twice is a no-op.</summary>
    public async Task ReportAsync(Guid me, Guid postId, ReportRequest request, CancellationToken cancellationToken)
    {
        await FindAsync(postId, cancellationToken);
        if (request.CommentId is { } commentId && !await db.Set<KudosComment>().AnyAsync(c => c.Id == commentId && c.PostId == postId, cancellationToken))
        {
            throw Invalid();
        }

        var exists = await db.Set<KudosReport>().AnyAsync(r => r.PostId == postId && r.CommentId == request.CommentId && r.ReporterId == me, cancellationToken);
        if (!exists)
        {
            db.Add(new KudosReport
            {
                PostId = postId,
                CommentId = request.CommentId,
                ReporterId = me,
                Reason = TextHelper.Clean(request.Reason ?? string.Empty),
                CreatedAt = clock.GetUtcNow(),
            });
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    private async Task<int> GivenTodayAsync(Guid me, CancellationToken cancellationToken)
    {
        var (start, end) = QatarTimeHelper.DayBoundsUtc(QatarTimeHelper.ToQatarDate(clock.GetUtcNow()));
        return -await db.Set<CoinLedgerEntry>()
            .Where(e => e.EmployeeId == me && e.Kind == CoinEntryKind.KudosGiven && e.OccurredAt >= start && e.OccurredAt < end)
            .SumAsync(e => e.Amount, cancellationToken);
    }

    private async Task CheckCapAsync(Guid me, int coins, int cap, CancellationToken cancellationToken)
    {
        if (coins > 0 && await GivenTodayAsync(me, cancellationToken) + coins > cap)
        {
            throw AppException.Conflict(KudosErrors.DailyCapReached);
        }
    }

    private string CheckText(string value, int maxLength)
    {
        var text = KudosTextFilter.StripTags(TextHelper.Clean(value));
        if (text.Length == 0 || text.Length > maxLength || textFilter.IsBlocked(text))
        {
            throw Invalid();
        }

        return text;
    }

    private async Task<KudosPost> FindAsync(Guid id, CancellationToken cancellationToken) =>
        await db.Set<KudosPost>().AsNoTracking().FirstOrDefaultAsync(p => p.Id == id && p.HiddenAt == null, cancellationToken)
        ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);

    private Task PushUpdatedAsync(Guid postId, CancellationToken cancellationToken) =>
        realtime.SendToAllAsync(UpdatedEvent, new { id = postId.ToString() }, cancellationToken);

    private static NotificationExtras Extras(Colleague actor, Guid postId, int? coins) =>
        new(coins is > 0 ? coins : null, postId.ToString(), Guid.Parse(actor.Id), Initials(actor.FullName));

    private static string Initials(string name)
    {
        var words = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return words.Length == 0 ? "?" : $"{words[0][0]}{(words.Length > 1 ? words[^1][0] : string.Empty)}".ToUpperInvariant();
    }

    private static AppException Invalid() => AppException.BadRequest(KudosErrors.InvalidInput);

    /// <summary>Wallet subjects are capped at 120 characters in the ledger.</summary>
    private static string Subject(string name) => name.Length <= 120 ? name : name[..120];
}
