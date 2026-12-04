using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Coins.Dtos;
using CgbSteps.Api.Features.Coins.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Coins.Services;

public sealed class CoinSettingsService(AppDbContext db, TimeProvider clock)
{
    public async Task<CoinSettingsDto> GetAsync(CancellationToken cancellationToken) =>
        ToDto(await db.Set<CoinSettings>().AsNoTracking().FirstAsync(s => s.Id == CoinSettings.SingletonId, cancellationToken));

    public async Task<CoinSettingsDto> UpdateAsync(CoinSettingsDto value, CancellationToken cancellationToken)
    {
        var settings = await db.Set<CoinSettings>().FirstAsync(s => s.Id == CoinSettings.SingletonId, cancellationToken);
        settings.Update(value.DailyGoalReward, value.DailyGiftCap, value.MaxGiftRecipients, value.Streak7Reward, value.Streak15Reward, value.Streak30Reward, clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(settings);
    }

    private static CoinSettingsDto ToDto(CoinSettings s) =>
        new(s.DailyGoalReward, s.DailyGiftCap, s.MaxGiftRecipients, s.Streak7Reward, s.Streak15Reward, s.Streak30Reward);
}
