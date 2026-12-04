using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Auth.Dtos;

public sealed class SignInRequest
{
    [Required]
    [StringLength(20)]
    public string EmployeeId { get; init; } = string.Empty;

    [Required]
    [StringLength(128)]
    public string Password { get; init; } = string.Empty;
}
