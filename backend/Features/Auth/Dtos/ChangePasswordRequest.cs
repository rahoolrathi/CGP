using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Auth.Dtos;

public sealed class ChangePasswordRequest
{
    [Required]
    [StringLength(128)]
    public string Current { get; init; } = string.Empty;

    [Required]
    [StringLength(128)]
    public string Next { get; init; } = string.Empty;
}
