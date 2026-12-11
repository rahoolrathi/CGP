using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Employees.Helpers;

namespace CgbSteps.Api.Features.Employees.Dtos;

public sealed class CreateEmployeeRequest
{
    [Required]
    [RegularExpression(EmployeeRules.EmployeeIdPattern)]
    public string EmployeeId { get; init; } = string.Empty;

    [Required]
    [StringLength(EmployeeRules.FullNameMaxLength, MinimumLength = EmployeeRules.FullNameMinLength)]
    public string FullName { get; init; } = string.Empty;

    /// <summary>Optional: can be added later, but the employee can't sign up until it is set.</summary>
    [StringLength(EmployeeRules.WorkEmailMaxLength)]
    [EmailAddress]
    public string? WorkEmail { get; init; }

    [Required]
    public Guid? DepartmentId { get; init; }
}
