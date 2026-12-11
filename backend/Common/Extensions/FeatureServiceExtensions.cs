using CgbSteps.Api.Common.Jobs;
using CgbSteps.Api.Common.Translation;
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
    /// <summary>Azure AI Translator when AZURE_TRANSLATOR_KEY is set; otherwise admin text is used as typed.</summary>
    public static IServiceCollection AddTranslation(this IServiceCollection services, IConfiguration configuration)
    {
        if (TranslatorSettings.Load(configuration) is { } settings)
        {
            services.AddSingleton(settings);
            services.AddHttpClient<ITextTranslator, AzureTextTranslator>(http => http.Timeout = TimeSpan.FromSeconds(5)).RemoveAllLoggers();
        }
        else
        {
            services.AddSingleton<ITextTranslator, CopyTextTranslator>();
        }

        return services;
    }

    public static IServiceCollection AddFeatures(this IServiceCollection services)
    {
        services.AddSingleton<ActivitySignal>();
        services.AddScoped<ICoinLedger, CoinLedger>();
        services.AddScoped<WalletService>();
        services.AddScoped<CoinSettingsService>();
        services.AddScoped<DailyGoalRewarder>();
        services.AddScoped<ProfileService>();
        services.AddScoped<AccountDeletionService>();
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
        services.AddSingleton<Features.Kudos.Helpers.KudosTextFilter>();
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

        services.AddScoped<Data.DemoDayFiller>();
        services.AddHostedService<DemoDayJob>();
        return services;
    }
}
