using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Entities;

namespace CgbSteps.Api.Features.Auth.Interfaces;

public interface ITokenService
{
    /// <summary>Creates an access token and a new refresh token for the device. The caller saves changes.</summary>
    SignInResponse Issue(Account account, Device device, DateTimeOffset now, bool isAdminSession);
}
