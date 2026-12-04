using CgbSteps.Api.Features.SystemInfo.Dtos;
using CgbSteps.Api.Features.SystemInfo.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CgbSteps.Api.Features.SystemInfo.Controllers;

[ApiController]
[Route("api/v1/system")]
public sealed class SystemController(ISystemService systemService) : ControllerBase
{
    [HttpGet("info")]
    [AllowAnonymous]
    public ActionResult<SystemInfoResponse> GetInfo() => systemService.GetInfo();
}
