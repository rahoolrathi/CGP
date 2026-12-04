using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Auth.Dtos;

public sealed class TicketPasswordRequest
{
    [Required]
    [StringLength(100)]
    public string Ticket { get; init; } = string.Empty;

    [Required]
    [StringLength(128)]
    public string Password { get; init; } = string.Empty;
}
