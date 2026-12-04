namespace CgbSteps.Api.Features.History.Dtos;

public sealed record MetricGoals(int Steps, double Distance, int Active, int Calories);

public sealed record StreakDay(DateOnly Date, bool Reached);

public sealed record StreakMilestone(int Days, int Reward, string Status);

public sealed record StreakSummary(int Current, int Best, IReadOnlyList<StreakDay> LastSevenDays, IReadOnlyList<StreakMilestone> Milestones);

public sealed record HistorySummary(DateOnly Today, DateOnly FirstDay, MetricGoals Goals, int CoinBalance, StreakSummary Streak);

public sealed record CollectResult(int CoinBalance, StreakSummary Streak);
