using CgbSteps.Api.Common.Audit;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Coins.Dtos;
using CgbSteps.Api.Features.Coins.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Coins.Controllers;

[ApiController]
[Route("api/v1/admin/coin-settings")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class AdminCoinSettingsController(CoinSettingsService settings) : ControllerBase
{
    [HttpGet]
    public Task<CoinSettingsDto> Get(CancellationToken cancellationToken) => settings.GetAsync(cancellationToken);

    [HttpPut]
    [Audited("coinSettings.update")]
    public Task<CoinSettingsDto> Update(CoinSettingsDto value, CancellationToken cancellationToken) =>
        settings.UpdateAsync(value, cancellationToken);
}
