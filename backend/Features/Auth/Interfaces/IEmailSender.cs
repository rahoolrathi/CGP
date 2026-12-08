using CgbSteps.Api.Features.Auth.Entities;

namespace CgbSteps.Api.Features.Auth.Interfaces;

public interface IEmailSender
{
    /// <param name="arabic">Write the email in Arabic (the app language), otherwise English.</param>
    Task SendCodeAsync(string employeeId, string email, CodePurpose purpose, string code, bool arabic, CancellationToken cancellationToken);
}
