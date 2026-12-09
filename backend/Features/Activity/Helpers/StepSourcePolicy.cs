namespace CgbSteps.Api.Features.Activity.Helpers;

/// <summary>
/// Apps whose step counts are accepted without review. A day whose steps come from any other
/// app (for example one that lets people type a number in) is saved but flagged for an admin.
/// Extend with Activity:TrustedStepSources (a list of Android package names).
/// </summary>
public sealed class StepSourcePolicy
{
    private static readonly string[] Defaults =
    [
        "android", // Android 14+ platform step counter
        "com.android.healthconnect.controller",
        "com.google.android.apps.healthdata",
        "com.google.android.apps.fitness",
        "com.google.android.gms",
        "com.sec.android.app.shealth",
        "com.samsung.android.wear.shealth",
        "com.huawei.health",
        "com.mi.health",
        "com.xiaomi.wearable",
        "com.fitbit.FitbitMobile",
        "com.garmin.android.apps.connectmobile",
        "com.oneplus.health",
        "com.oplus.health",
        "com.heytap.health",
        "com.withings.wiscale2",
        "com.polar.polarflow",
        "com.ouraring.oura",
        "com.whoop.android",
        "com.zepp.android",
        "com.huami.watch.hmwatchmanager",
    ];

    private readonly HashSet<string> trusted;

    public StepSourcePolicy(IConfiguration configuration)
    {
        trusted = new HashSet<string>(Defaults, StringComparer.Ordinal);
        foreach (var extra in configuration.GetSection("Activity:TrustedStepSources").Get<string[]>() ?? [])
        {
            trusted.Add(extra.Trim());
        }
    }

    public bool AllTrusted(IEnumerable<string> sources) => sources.All(s => trusted.Contains(s.Trim()));
}
