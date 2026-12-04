using CgbSteps.Api.Features.Coins.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Coins.Database;

public sealed class CoinSettingsConfiguration : IEntityTypeConfiguration<CoinSettings>
{
    public void Configure(EntityTypeBuilder<CoinSettings> builder)
    {
        builder.ToTable("coin_settings");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();
        builder.HasData(new { Id = CoinSettings.SingletonId, DailyGoalReward = 5, DailyGiftCap = 50, MaxGiftRecipients = 5, Streak7Reward = 20, Streak15Reward = 50, Streak30Reward = 100, UpdatedAt = DateTimeOffset.UnixEpoch });
    }
}
