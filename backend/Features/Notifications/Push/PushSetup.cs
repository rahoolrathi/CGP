using FirebaseAdmin;
using FirebaseAdmin.Messaging;
using Google.Apis.Auth.OAuth2;

namespace CgbSteps.Api.Features.Notifications.Push;

/// <summary>
/// Turns on FCM when a Firebase service-account key is given: FIREBASE_CREDENTIALS_PATH points to the
/// key file (kept outside the repo), or FIREBASE_CREDENTIALS_JSON holds its contents, raw or base64, for
/// hosts that only take environment variables. Without either, pushes are skipped.
/// </summary>
public static class PushSetup
{
    public const string CredentialsPathKey = "FIREBASE_CREDENTIALS_PATH";
    public const string CredentialsJsonKey = "FIREBASE_CREDENTIALS_JSON";

    public static IServiceCollection AddPush(this IServiceCollection services, IConfiguration configuration)
    {
        var credential = ReadCredential(configuration);
        if (credential is null)
        {
            services.AddSingleton<IPushSender, NoPushSender>();
            return services;
        }

        var app = FirebaseApp.DefaultInstance ?? FirebaseApp.Create(new AppOptions { Credential = credential });
        services.AddSingleton(FirebaseMessaging.GetMessaging(app));
        services.AddSingleton<IPushSender, FcmPushSender>();
        return services;
    }

    private static GoogleCredential? ReadCredential(IConfiguration configuration)
    {
        var path = configuration[CredentialsPathKey];
        if (!string.IsNullOrWhiteSpace(path) && File.Exists(path))
        {
            return CredentialFactory.FromFile<ServiceAccountCredential>(path).ToGoogleCredential();
        }

        var json = configuration[CredentialsJsonKey]?.Trim();
        if (string.IsNullOrEmpty(json))
        {
            return null;
        }

        if (!json.StartsWith('{'))
        {
            json = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(json));
        }

        return CredentialFactory.FromJson<ServiceAccountCredential>(json).ToGoogleCredential();
    }
}
