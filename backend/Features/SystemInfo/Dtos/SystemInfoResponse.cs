namespace CgbSteps.Api.Features.SystemInfo.Dtos;

public sealed record SystemInfoResponse(string Version, DateTimeOffset ServerTimeUtc, DateOnly QatarDate);
