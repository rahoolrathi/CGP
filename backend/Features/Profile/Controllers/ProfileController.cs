using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Profile.Dtos;
using CgbSteps.Api.Features.Profile.Services;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Profile.Controllers;

[ApiController]
[Route("api/v1/me")]
public sealed class ProfileController(ProfileService profiles) : ControllerBase
{
    [HttpGet("profile")]
    public Task<ProfileResponse> Get(CancellationToken cancellationToken) =>
        profiles.GetAsync(User.GetEmployeeId(), User.GetDeviceId(), cancellationToken);

    [HttpPut("profile/details")]
    public Task<ProfileDetailsDto> SaveDetails(ProfileDetailsDto details, CancellationToken cancellationToken) =>
        profiles.SaveDetailsAsync(User.GetEmployeeId(), details, cancellationToken);

    [HttpPatch("settings")]
    public Task<ProfileSettingsDto> SaveSettings(ProfileSettingsPatch patch, CancellationToken cancellationToken) =>
        profiles.SaveSettingsAsync(User.GetEmployeeId(), patch, cancellationToken);
}
