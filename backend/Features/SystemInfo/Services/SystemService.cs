using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.SystemInfo.Dtos;
using CgbSteps.Api.Features.SystemInfo.Interfaces;

namespace CgbSteps.Api.Features.SystemInfo.Services;

public sealed class SystemService(TimeProvider clock) : ISystemService
{
    public SystemInfoResponse GetInfo()
    {
        var now = clock.GetUtcNow();
        return new SystemInfoResponse(AppVersion.Current, now, QatarTimeHelper.ToQatarDate(now));
    }
}
