using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Employees.Dtos;

public sealed class ChangeDepartmentRequest
{
    [Required]
    public Guid? DepartmentId { get; init; }
}
