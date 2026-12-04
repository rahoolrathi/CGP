using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Coins.Dtos;

public sealed class WalletQuery
{
    [RegularExpression("^(week|month|lastMonth|all)$")]
    public string Range { get; init; } = "all";

    [RegularExpression("^(all|challenges|kudos|steps)$")]
    public string Source { get; init; } = "all";

    [RegularExpression("^(all|in|out)$")]
    public string Flow { get; init; } = "all";

    [StringLength(20)]
    public string? Cursor { get; init; }

    [Range(1, 100)]
    public int Limit { get; init; } = 30;
}
