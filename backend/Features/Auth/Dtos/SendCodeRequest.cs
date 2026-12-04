using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Auth.Dtos;

public class SendCodeRequest
{
    [Required]
    [RegularExpression("^(signUp|reset)$")]
    public string Purpose { get; init; } = string.Empty;

    [Required]
    [StringLength(20)]
    public string EmployeeId { get; init; } = string.Empty;

    [Required]
    [StringLength(254)]
    public string Email { get; init; } = string.Empty;
}
