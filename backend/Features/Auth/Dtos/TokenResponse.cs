namespace CgbSteps.Api.Features.Auth.Dtos;

/// <param name="ExpiresIn">Seconds until the access token expires.</param>
public sealed record TokenResponse(string AccessToken, string RefreshToken, int ExpiresIn);
