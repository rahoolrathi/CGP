namespace CgbSteps.Api.Features.SystemInfo.Dtos;

/// <summary>WorkEmailDomain: the domain sign-up emails must use (WORK_EMAIL_DOMAIN).</summary>
public sealed record SystemInfoResponse(string Version, DateTimeOffset ServerTimeUtc, DateOnly QatarDate, string WorkEmailDomain);
