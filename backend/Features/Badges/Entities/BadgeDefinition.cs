namespace CgbSteps.Api.Features.Badges.Entities;

/// <summary>A badge in the catalogue. Name and goal text come from i18n `badges.items.&lt;id&gt;`.</summary>
public sealed class BadgeDefinition
{
    private BadgeDefinition()
    {
    }

    public string Id { get; private set; } = string.Empty;

    public string Category { get; private set; } = string.Empty;

    public string Tier { get; private set; } = string.Empty;

    public string Icon { get; private set; } = string.Empty;

    public int Coins { get; private set; }

    public long Target { get; private set; }

    public string Unit { get; private set; } = string.Empty;

    public BadgeMetric Metric { get; private set; }

    public int SortOrder { get; private set; }

    public bool IsEnabled { get; private set; } = true;

    public void SetEnabled(bool enabled) => IsEnabled = enabled;

    public static object Seed(int order, string id, string category, string tier, string icon, int coins, long target, string unit, BadgeMetric metric) =>
        new { Id = id, Category = category, Tier = tier, Icon = icon, Coins = coins, Target = target, Unit = unit, Metric = metric, SortOrder = order, IsEnabled = true };
}
