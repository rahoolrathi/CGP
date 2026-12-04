using CgbSteps.Api.Features.Badges.Entities;
using CgbSteps.Api.Features.Employees.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using M = CgbSteps.Api.Features.Badges.Entities.BadgeMetric;

namespace CgbSteps.Api.Features.Badges.Database;

public sealed class BadgeDefinitionConfiguration : IEntityTypeConfiguration<BadgeDefinition>
{
    public void Configure(EntityTypeBuilder<BadgeDefinition> builder)
    {
        builder.ToTable("badge_definitions");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Id).HasMaxLength(64);
        builder.Property(b => b.Category).HasMaxLength(20);
        builder.Property(b => b.Tier).HasMaxLength(20);
        builder.Property(b => b.Icon).HasMaxLength(20);
        builder.Property(b => b.Unit).HasMaxLength(20);
        builder.Property(b => b.Metric).HasConversion<string>().HasMaxLength(30);

        // Same catalogue as the mobile app's fake data and i18n keys.
        builder.HasData(
            BadgeDefinition.Seed(1, "first10k", "steps", "bronze", "footprints", 20, 1, "days", M.TenKDays),
            BadgeDefinition.Seed(2, "club100k", "steps", "silver", "route", 50, 100_000, "steps", M.TotalSteps),
            BadgeDefinition.Seed(3, "halfMillion", "steps", "gold", "mountain", 100, 500_000, "steps", M.TotalSteps),
            BadgeDefinition.Seed(4, "million", "steps", "gold", "crown", 200, 1_000_000, "steps", M.TotalSteps),
            BadgeDefinition.Seed(5, "earlyBird", "steps", "silver", "sun", 50, 10, "mornings", M.EarlyMornings),
            BadgeDefinition.Seed(6, "streak3", "streaks", "bronze", "flame", 20, 3, "days", M.BestStreak),
            BadgeDefinition.Seed(7, "streak7", "streaks", "silver", "flame", 50, 7, "days", M.BestStreak),
            BadgeDefinition.Seed(8, "streak30", "streaks", "gold", "zap", 150, 30, "days", M.BestStreak),
            BadgeDefinition.Seed(9, "firstChallenge", "challenges", "bronze", "flag", 20, 1, "challenges", M.ChallengesFinished),
            BadgeDefinition.Seed(10, "podium", "challenges", "silver", "trophy", 75, 1, "challenges", M.ChallengePodiums),
            BadgeDefinition.Seed(11, "champion", "challenges", "gold", "crown", 150, 1, "wins", M.ChallengeWins),
            BadgeDefinition.Seed(12, "teamPlayer", "challenges", "special", "users", 100, 5, "races", M.DepartmentRaces),
            BadgeDefinition.Seed(13, "firstKudos", "kudos", "bronze", "heart", 20, 1, "kudos", M.KudosSent),
            BadgeDefinition.Seed(14, "generous", "kudos", "silver", "gift", 50, 20, "gifts", M.GiftsSent),
            BadgeDefinition.Seed(15, "appreciated", "kudos", "gold", "star", 100, 50, "kudos", M.KudosReceived));
    }
}

public sealed class EmployeeBadgeConfiguration : IEntityTypeConfiguration<EmployeeBadge>
{
    public void Configure(EntityTypeBuilder<EmployeeBadge> builder)
    {
        builder.ToTable("employee_badges");
        builder.HasKey(b => new { b.EmployeeId, b.BadgeId });
        builder.HasOne<BadgeDefinition>().WithMany().HasForeignKey(b => b.BadgeId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(b => b.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}
