namespace CgbSteps.Api.Features.Auth.Dtos;

public sealed record DeviceResponse(Guid Id, string Name, DateTimeOffset CreatedAt, DateTimeOffset LastActiveAt, bool IsCurrent);
