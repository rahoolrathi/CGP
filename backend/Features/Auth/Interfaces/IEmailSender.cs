using CgbSteps.Api.Features.Auth.Entities;

namespace CgbSteps.Api.Features.Auth.Interfaces;

public interface IEmailSender
{
    Task SendCodeAsync(string employeeId, string email, CodePurpose purpose, string code, CancellationToken cancellationToken);
}
