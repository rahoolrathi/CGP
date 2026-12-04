namespace CgbSteps.Api.Features.Kudos.Entities;

public enum KudosValue
{
    Teamwork,
    AboveAndBeyond,
    HelpingHand,
    Leadership,
    CustomerFirst,
}

public enum KudosSticker
{
    Shukran,
    Mabrook,
    Yalla,
    Bravo,
}

public sealed class KudosPost
{
    private KudosPost()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>Database order; the feed cursor.</summary>
    public long Seq { get; private set; }

    public Guid AuthorId { get; private set; }

    public KudosValue Value { get; private set; }

    public string Message { get; private set; } = string.Empty;

    public KudosSticker? Sticker { get; private set; }

    /// <summary>True when the author gave every recipient the same coins.</summary>
    public bool EqualSplit { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>Set when an admin takes the post down; it then disappears from the wall.</summary>
    public DateTimeOffset? HiddenAt { get; private set; }

    public string? HiddenReason { get; private set; }

    public static KudosPost Create(Guid authorId, KudosValue value, string message, KudosSticker? sticker, bool equalSplit, DateTimeOffset now) => new()
    {
        AuthorId = authorId,
        Value = value,
        Message = message,
        Sticker = sticker,
        EqualSplit = equalSplit,
        CreatedAt = now,
    };

    public void Hide(string reason, DateTimeOffset now)
    {
        HiddenAt = now;
        HiddenReason = reason;
    }

    public void Restore()
    {
        HiddenAt = null;
        HiddenReason = null;
    }
}

public sealed class KudosRecipient
{
    public Guid PostId { get; set; }

    public Guid EmployeeId { get; set; }

    public int Position { get; set; }

    public int FromKudos { get; set; }

    public int FromGifts { get; set; }
}

public sealed class KudosCoinEvent
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid PostId { get; set; }

    public Guid GiverId { get; set; }

    public bool IsGift { get; set; }

    public int Coins { get; set; }

    /// <summary>Null when shared by everyone recognised.</summary>
    public List<Guid>? RecipientIds { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class KudosComment
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid PostId { get; set; }

    public Guid AuthorId { get; set; }

    public string Text { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? HiddenAt { get; set; }
}

/// <summary>One person's emoji on a post (CommentId null) or on one of its comments.</summary>
public sealed class KudosReaction
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid PostId { get; set; }

    public Guid? CommentId { get; set; }

    public Guid EmployeeId { get; set; }

    public string Emoji { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class KudosReport
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid PostId { get; set; }

    public Guid? CommentId { get; set; }

    public Guid ReporterId { get; set; }

    public string Reason { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? ResolvedAt { get; set; }
}
