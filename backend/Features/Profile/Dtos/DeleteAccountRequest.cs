using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Profile.Dtos;

public sealed class DeleteAccountRequest
{
    [Required]
    [StringLength(128)]
    public string Password { get; init; } = string.Empty;
}
