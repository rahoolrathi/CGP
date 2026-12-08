using CgbSteps.Api.Common.Jobs;
using CgbSteps.Api.Features.Activity.Services;
using CgbSteps.Api.Features.Announcements.Services;
using CgbSteps.Api.Features.Badges.Interfaces;
using CgbSteps.Api.Features.Badges.Services;
using CgbSteps.Api.Features.Challenges.Services;
using CgbSteps.Api.Features.Coins.Interfaces;
using CgbSteps.Api.Features.Coins.Services;
using CgbSteps.Api.Features.History.Services;
using CgbSteps.Api.Features.Kudos.Services;
using CgbSteps.Api.Features.Notifications.Services;
using CgbSteps.Api.Features.Profile.Services;
using CgbSteps.Api.Features.Rankings.Services;
using CgbSteps.Api.Features.Support.Services;
using CgbSteps.Api.Features.Calories.Services;
using CgbSteps.Api.Features.Water.Services;

namespace CgbSteps.Api.Common.Extensions;

internal static class FeatureServiceExtensions
{
    public static IServiceCollection AddFeatures(this IServiceCollection services)
    {
        services.AddSingleton<ActivitySignal>();
        services.AddScoped<ICoinLedger, CoinLedger>();
        services.AddScoped<WalletService>();
        services.AddScoped<CoinSettingsService>();
        services.AddScoped<DailyGoalRewarder>();
        services.AddScoped<ProfileService>();
        services.AddScoped<HistoryService>();
        services.AddScoped<RankLookup>();
        services.AddScoped<NotificationService>();
        services.AddScoped<BadgeService>();
        services.AddScoped<BadgeAwarder>();
        services.AddScoped<IBadgeMetricSource, StepBadgeMetrics>();

        services.AddScoped<RankingService>();
        services.AddScoped<RankingRefresher>();

        services.AddScoped<ChallengeService>();
        services.AddScoped<ChallengeRefresher>();
        services.AddScoped<AdminChallengeService>();
        services.AddScoped<IBadgeMetricSource, ChallengeBadgeMetrics>();

        services.AddScoped<KudosViews>();
        services.AddScoped<KudosService>();
        services.AddScoped<KudosModerationService>();
        services.AddScoped<IBadgeMetricSource, KudosBadgeMetrics>();

        services.AddScoped<WaterService>();
        services.AddScoped<CalorieService>();
        services.AddScoped<SupportService>();

        services.AddScoped<AnnouncementService>();
        services.AddScoped<AdminAnnouncementService>();
        services.AddScoped<AnnouncementDelivery>();

        services.AddHostedService<BadgeJob>();
        services.AddHostedService<RankingJob>();
        services.AddHostedService<ChallengeJob>();
        services.AddHostedService<MaintenanceJob>();
        services.AddHostedService<AnnouncementJob>();
        return services;
    }
}
