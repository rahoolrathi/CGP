using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Interfaces;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace CgbSteps.Api.Features.Auth.Services;

public sealed class TokenService(IAuthRepository auth, JwtSigningKey signingKey, IConfiguration configuration) : ITokenService
{
    private static readonly JsonWebTokenHandler Handler = new();

    public SignInResponse Issue(Account account, Device device, DateTimeOffset now, bool isAdminSession)
    {
        var employee = account.Employee;
        var accessToken = Handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = configuration["Auth:Issuer"],
            Audience = configuration["Auth:Audience"],
            IssuedAt = now.UtcDateTime,
            NotBefore = now.UtcDateTime,
            Expires = (now + TokenLifetimes.Access).UtcDateTime,
            SigningCredentials = signingKey.Credentials,
            Claims = new Dictionary<string, object>
            {
                [AuthClaims.Subject] = employee.Id.ToString(),
                [AuthClaims.Role] = (isAdminSession && device.IsAdminSession ? account.Role : AccountRole.Employee).ToString(),
                [AuthClaims.Device] = device.Id.ToString(),
                [AuthClaims.Department] = employee.DepartmentId.ToString(),
            },
        });

        var refreshToken = SecretHelper.NewToken();
        var refreshExpires = isAdminSession ? device.CreatedAt + TokenLifetimes.AdminSession : now + TokenLifetimes.Mobile;
        auth.Add(RefreshToken.Create(device.Id, SecretHelper.Hash(refreshToken), now, refreshExpires));

        return new SignInResponse(
            new AuthEmployee(employee.Id, employee.EmployeeId, employee.FullName, employee.Department.Name, employee.WorkEmail),
            accessToken,
            refreshToken,
            (int)TokenLifetimes.Access.TotalSeconds);
    }
}
