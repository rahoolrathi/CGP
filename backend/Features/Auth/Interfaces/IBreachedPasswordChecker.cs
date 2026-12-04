namespace CgbSteps.Api.Features.Auth.Interfaces;

public interface IBreachedPasswordChecker
{
    /// <summary>True only when the password is known to be breached. Unknown (service down) counts as not breached.</summary>
    Task<bool> IsBreachedAsync(string password, CancellationToken cancellationToken);
}
