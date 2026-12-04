using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Auth.Services;

/// <summary>
/// Admin TOTP: password first (AuthService), then enrol or enter a code to get the admin session.
/// Recovery codes are stored hashed and work once each.
/// </summary>
public sealed class AdminMfaService(AppDbContext db, IAuthService auth, MfaSecretProtector protector, TimeProvider clock)
{
    public const string EnrolRequired = "enrolRequired";
    public const string CodeRequired = "codeRequired";
    public const string AlreadyEnrolled = "alreadyEnrolled";
    public const string StepUpRequired = "stepUpRequired";
    public static readonly TimeSpan StepUpWindow = TimeSpan.FromMinutes(5);
    private const string Issuer = "CGB Steps";
    private const int RecoveryCodeCount = 10;

    private static AppException Expired => new(StatusCodes.Status410Gone, AppConstants.ErrorCodes.CodeExpired);

    private static AppException WrongCode => AppException.BadRequest(AppConstants.ErrorCodes.WrongCode);

    public async Task<AdminSignInStep> SignInAsync(SignInRequest request, CancellationToken cancellationToken)
    {
        var account = await auth.CheckPasswordAsync(request, adminOnly: true, cancellationToken);
        var ticket = SecretHelper.NewToken();
        db.Add(new MfaChallenge { AccountId = account.Id, TicketHash = SecretHelper.Hash(ticket), ExpiresAt = clock.GetUtcNow() + MfaChallenge.Lifetime });
        await db.SaveChangesAsync(cancellationToken);
        var enrolled = await db.Set<AdminMfa>().AnyAsync(m => m.AccountId == account.Id && m.EnabledAt != null, cancellationToken);
        return new AdminSignInStep(enrolled ? CodeRequired : EnrolRequired, ticket);
    }

    /// <summary>Creates (or replaces) a pending secret. Refused once TOTP is enabled.</summary>
    public async Task<MfaEnrolment> EnrolAsync(string ticket, CancellationToken cancellationToken)
    {
        var challenge = await ChallengeAsync(ticket, cancellationToken);
        var mfa = await db.Set<AdminMfa>().FirstOrDefaultAsync(m => m.AccountId == challenge.AccountId, cancellationToken);
        if (mfa?.EnabledAt is not null)
        {
            throw AppException.Conflict(AlreadyEnrolled);
        }

        var secret = System.Security.Cryptography.RandomNumberGenerator.GetBytes(Totp.SecretBytes);
        if (mfa is null)
        {
            mfa = new AdminMfa { AccountId = challenge.AccountId };
            db.Add(mfa);
        }

        mfa.SecretCipher = protector.Protect(secret);
        mfa.CreatedAt = clock.GetUtcNow();
        mfa.LastStep = 0;
        await db.SaveChangesAsync(cancellationToken);

        var employeeId = await db.Accounts.Where(a => a.Id == challenge.AccountId).Select(a => a.Employee.EmployeeId).FirstAsync(cancellationToken);
        var base32 = Totp.Base32(secret);
        var label = Uri.EscapeDataString($"{Issuer}:{employeeId}");
        return new MfaEnrolment(base32, $"otpauth://totp/{label}?secret={base32}&issuer={Uri.EscapeDataString(Issuer)}&algorithm=SHA1&digits=6&period=30");
    }

    public async Task<(SignInResponse Session, IReadOnlyList<string>? RecoveryCodes)> VerifyAsync(MfaVerifyRequest request, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var challenge = await ChallengeAsync(request.MfaTicket, cancellationToken);
        var mfa = await db.Set<AdminMfa>().FirstOrDefaultAsync(m => m.AccountId == challenge.AccountId, cancellationToken) ?? throw WrongCode;
        challenge.Attempts++;

        var code = request.Code.Trim().Replace("-", string.Empty, StringComparison.Ordinal).ToUpperInvariant();
        var step = Totp.Match(protector.Unprotect(mfa.SecretCipher), code, now, mfa.LastStep);
        if (step is { } accepted)
        {
            mfa.LastStep = accepted;
        }
        else if (mfa.EnabledAt is null || !await UseRecoveryCodeAsync(challenge.AccountId, code, now, cancellationToken))
        {
            await db.SaveChangesAsync(cancellationToken);
            throw WrongCode;
        }

        IReadOnlyList<string>? recoveryCodes = null;
        if (mfa.EnabledAt is null)
        {
            mfa.EnabledAt = now;
            recoveryCodes = await NewRecoveryCodesAsync(challenge.AccountId, cancellationToken);
        }

        challenge.UsedAt = now;
        await db.SaveChangesAsync(cancellationToken);

        var account = await db.Accounts.Include(a => a.Employee).ThenInclude(e => e.Department).FirstAsync(a => a.Id == challenge.AccountId, cancellationToken);
        var session = await auth.StartSessionAsync(account, DeviceName.AdminWeb, adminOnly: true, now, cancellationToken);
        return (session, recoveryCodes);
    }

    /// <summary>A fresh TOTP code inside an admin session unlocks destructive actions for a few minutes.</summary>
    public async Task StepUpAsync(Guid employeeId, Guid deviceId, string code, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var device = await db.Devices.FirstOrDefaultAsync(d => d.Id == deviceId && d.Account.EmployeeId == employeeId && d.IsAdminSession && d.RevokedAt == null, cancellationToken)
            ?? throw new AppException(StatusCodes.Status401Unauthorized, AppConstants.ErrorCodes.Unauthorized);
        var mfa = await db.Set<AdminMfa>().FirstOrDefaultAsync(m => m.AccountId == device.AccountId && m.EnabledAt != null, cancellationToken) ?? throw WrongCode;
        var step = Totp.Match(protector.Unprotect(mfa.SecretCipher), code.Trim(), now, mfa.LastStep) ?? throw WrongCode;
        mfa.LastStep = step;
        device.MarkStepUp(now);
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<bool> UseRecoveryCodeAsync(Guid accountId, string code, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var hash = SecretHelper.Hash(code);
        var match = await db.Set<RecoveryCode>().FirstOrDefaultAsync(c => c.AccountId == accountId && c.CodeHash == hash && c.UsedAt == null, cancellationToken);
        if (match is null)
        {
            return false;
        }

        match.UsedAt = now;
        return true;
    }

    private async Task<IReadOnlyList<string>> NewRecoveryCodesAsync(Guid accountId, CancellationToken cancellationToken)
    {
        await db.Set<RecoveryCode>().Where(c => c.AccountId == accountId).ExecuteDeleteAsync(cancellationToken);
        var codes = Enumerable.Range(0, RecoveryCodeCount).Select(_ => NewRecoveryCode()).ToList();
        db.AddRange(codes.Select(c => new RecoveryCode { AccountId = accountId, CodeHash = SecretHelper.Hash(c.Replace("-", string.Empty, StringComparison.Ordinal)) }));
        return codes;
    }

    /// <summary>10 characters from an unambiguous alphabet, shown as XXXXX-XXXXX.</summary>
    private static string NewRecoveryCode()
    {
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var chars = Enumerable.Range(0, 10).Select(_ => alphabet[System.Security.Cryptography.RandomNumberGenerator.GetInt32(alphabet.Length)]).ToArray();
        return string.Create(CultureInfo.InvariantCulture, $"{new string(chars, 0, 5)}-{new string(chars, 5, 5)}");
    }

    private async Task<MfaChallenge> ChallengeAsync(string ticket, CancellationToken cancellationToken)
    {
        var hash = SecretHelper.Hash(ticket);
        var challenge = await db.Set<MfaChallenge>().FirstOrDefaultAsync(c => c.TicketHash == hash, cancellationToken);
        return challenge is not null && challenge.IsUsable(clock.GetUtcNow()) ? challenge : throw Expired;
    }
}
