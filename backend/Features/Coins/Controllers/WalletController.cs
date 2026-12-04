using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Coins.Dtos;
using CgbSteps.Api.Features.Coins.Services;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.Coins.Controllers;

[ApiController]
[Route("api/v1/wallet")]
public sealed class WalletController(WalletService wallet) : ControllerBase
{
    [HttpGet("entries")]
    public Task<WalletPage> Entries([FromQuery] WalletQuery query, CancellationToken cancellationToken) =>
        wallet.PageAsync(User.GetEmployeeId(), query, cancellationToken);
}
