using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Auth.Dtos;

public sealed class RefreshRequest
{
    [Required]
    [StringLength(100)]
    public string RefreshToken { get; init; } = string.Empty;
}
