namespace CgbSteps.Api.Features.Auth.Dtos;

public sealed record SignInResponse(AuthEmployee Employee, string AccessToken, string RefreshToken, int ExpiresIn);
