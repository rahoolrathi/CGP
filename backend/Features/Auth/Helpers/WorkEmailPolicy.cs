using System.Text.RegularExpressions;
using CgbSteps.Api.Features.Employees.Helpers;

namespace CgbSteps.Api.Features.Auth.Helpers;

/// <summary>
/// Which email domain sign-up and password-reset codes go to. The roster keeps each person's
/// name part (lsdosari@...); the domain comes from WORK_EMAIL_DOMAIN, default cgb.gov.qa.
/// Setting it to another domain (e.g. gmail.com) is for testing only: then whoever owns
/// name@that-domain can receive that employee's code.
/// </summary>
public sealed partial class WorkEmailPolicy
{
    public const string DefaultDomain = "cgb.gov.qa";

    public WorkEmailPolicy(IConfiguration configuration)
    {
        var configured = configuration["WORK_EMAIL_DOMAIN"]?.Trim().TrimStart('@').ToLowerInvariant();
        if (string.IsNullOrEmpty(configured))
        {
            Domain = DefaultDomain;
        }
        else if (DomainRegex().IsMatch(configured))
        {
            Domain = configured;
        }
        else
        {
            throw new InvalidOperationException("WORK_EMAIL_DOMAIN must be a domain such as cgb.gov.qa.");
        }
    }

    public string Domain { get; }

    /// <summary>The roster email's name part at the configured domain.</summary>
    public string AddressFor(string rosterEmail)
    {
        var at = rosterEmail.LastIndexOf('@');
        var local = at < 0 ? rosterEmail : rosterEmail[..at];
        return $"{local.Trim().ToLowerInvariant()}@{Domain}";
    }

    /// <summary>Whether what the person typed is this employee's roster address.</summary>
    public bool Matches(string rosterEmail, string typed) =>
        string.Equals(AddressFor(rosterEmail), EmployeeRules.NormalizeEmail(typed), StringComparison.Ordinal);

    /// <summary>
    /// For employees with no roster email: the address they typed, if it is a valid address at the
    /// work domain, otherwise null.
    /// </summary>
    public string? OwnAddress(string typed)
    {
        var address = EmployeeRules.NormalizeEmail(typed);
        var local = address.Length > Domain.Length + 1 ? address[..^(Domain.Length + 1)] : string.Empty;
        // No "+tag" sub-addresses: one mailbox must not claim several employee IDs.
        return EmployeeRules.IsValidEmail(address)
            && address.EndsWith($"@{Domain}", StringComparison.Ordinal)
            && !local.Contains('+', StringComparison.Ordinal)
            ? address
            : null;
    }

    [GeneratedRegex(@"^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")]
    private static partial Regex DomainRegex();
}
