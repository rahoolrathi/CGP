using System.ComponentModel.DataAnnotations;
using CgbSteps.Api.Features.Auth.Entities;

namespace CgbSteps.Api.Features.Auth.Dtos;

/// <summary>The phone's FCM token and the app language push texts should use.</summary>
public sealed record PushTokenRequest(
    [Required, StringLength(Device.PushTokenMaxLength, MinimumLength = 20), RegularExpression(@"^[A-Za-z0-9_:\-]+$")] string Token,
    [Required, RegularExpression("^(en|ar)$")] string Language);
