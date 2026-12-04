using System.ComponentModel.DataAnnotations;

namespace CgbSteps.Api.Features.Auth.Dtos;

/// <summary>After a correct admin password: enrol TOTP first, or enter a code.</summary>
public sealed record AdminSignInStep(string Status, string MfaTicket);

public sealed record MfaTicketRequest([Required, MaxLength(100)] string MfaTicket);

public sealed record MfaEnrolment(string Secret, string OtpauthUri);

public sealed record MfaVerifyRequest([Required, MaxLength(100)] string MfaTicket, [Required, MaxLength(20)] string Code);

/// <summary>Recovery codes are shown once, right after enrolment.</summary>
public sealed record AdminMfaSession(AuthEmployee Employee, IReadOnlyList<string>? RecoveryCodes);

public sealed record StepUpRequest([Required, MaxLength(6)] string Code);
