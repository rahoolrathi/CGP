using CgbSteps.Api.Features.SystemInfo.Dtos;

namespace CgbSteps.Api.Features.SystemInfo.Interfaces;

public interface ISystemService
{
    SystemInfoResponse GetInfo();
}
