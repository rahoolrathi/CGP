using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Auth.Dtos;

public sealed class VerifyCodeRequest : SendCodeRequest
{
    [Required]
    [RegularExpression("^[0-9]{6}$")]
    public string Code { get; init; } = string.Empty;
}
