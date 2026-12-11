using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Employees.Helpers;

namespace CgbSteps.Api.Features.Employees.Dtos;

public sealed class ChangeWorkEmailRequest
{
    /// <summary>Null or empty clears it, which is only allowed before the employee signs up.</summary>
    [StringLength(EmployeeRules.WorkEmailMaxLength)]
    [EmailAddress]
    public string? WorkEmail { get; init; }
}
