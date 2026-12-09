using System.Diagnostics;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Common.Realtime;
using CgbSteps.Api.Features.Auth.Dtos;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Interfaces;
using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Employees.Helpers;

namespace CgbSteps.Api.Features.Auth.Services;

public sealed partial class AuthService(
    IAuthRepository auth,
    ITokenService tokens,
    IEmailSender email,
    WorkEmailPolicy workEmail,
    IBreachedPasswordChecker breached,
    TimeProvider clock,
    DeviceSessionGuard sessionGuard,
    IRealtime realtime,
    SignInThrottle throttle,
    ILogger<AuthService> logger) : IAuthService
{
    private static readonly TimeSpan ResendAfter = TimeSpan.FromSeconds(30);
    private const int MaxCodesPerHour = 5;

    private static AppException Invalid => new(StatusCodes.Status401Unauthorized, AppConstants.ErrorCodes.InvalidCredentials);

    private static AppException Expired => new(StatusCodes.Status410Gone, AppConstants.ErrorCodes.CodeExpired);

    private static AppException WrongCode => AppException.BadRequest(AppConstants.ErrorCodes.WrongCode);

    public async Task<SignInResponse> SignInAsync(
        SignInRequest request,
        string deviceName,
        bool adminOnly,
        CancellationToken cancellationToken)
    {
        var account = await CheckPasswordAsync(request, adminOnly, cancellationToken);
        return await StartSessionAsync(account, deviceName, adminOnly, clock.GetUtcNow(), cancellationToken);
    }

    public async Task<Account> CheckPasswordAsync(SignInRequest request, bool adminOnly, CancellationToken cancellationToken)
    {
        var started = Stopwatch.GetTimestamp();
        var id = EmployeeRules.NormalizeEmployeeId(request.EmployeeId);
        await throttle.ThrowIfBlockedAsync(id, cancellationToken);

        var account = await auth.FindAccountAsync(id, cancellationToken);
        bool ok;
        if (account is null)
        {
            PasswordHasher.VerifyDummy(request.Password);
            ok = false;
        }
        else
        {
            ok = PasswordHasher.Verify(request.Password, account.PasswordHash);
        }

        if (!ok || account is null || (adminOnly && account.Role != AccountRole.Admin))
        {
            // Unknown IDs, wrong passwords and non-admins look the same: same count, same answer,
            // same minimum time.
            await throttle.RecordFailureAsync(id, cancellationToken);
            await throttle.ThrowIfSprayingAsync(cancellationToken);
            await throttle.PadAsync(started, cancellationToken);
            throw Invalid;
        }

        await throttle.ResetAsync(id, cancellationToken);
        account.RecordSignIn();
        await auth.SaveChangesAsync(cancellationToken);
        return account;
    }

    public async Task SendCodeAsync(SendCodeRequest request, bool arabic, CancellationToken cancellationToken)
    {
        // Every outcome takes the same minimum time and the email goes out in the background,
        // so neither timing nor the answer shows whether the ID and address matched.
        var started = Stopwatch.GetTimestamp();
        await SendCodeCoreAsync(request, arabic, cancellationToken);
        await throttle.PadAsync(started, cancellationToken);
    }

    private async Task SendCodeCoreAsync(SendCodeRequest request, bool arabic, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var purpose = ParsePurpose(request.Purpose);
        var employee = await auth.FindEmployeeAsync(EmployeeRules.NormalizeEmployeeId(request.EmployeeId), cancellationToken);
        var address = employee is null ? null : await CodeAddressAsync(employee, request.Email, purpose, cancellationToken);
        // Every skip answers the same 202 (no account enumeration); the log says why, for support.
        if (employee is null || address is null)
        {
            LogCodeSkipped(logger, purpose, employee is null ? "unknown_employee" : "email_not_accepted");
            return;
        }

        var hasAccount = await auth.AccountExistsAsync(employee.Id, cancellationToken);
        if (hasAccount != (purpose == CodePurpose.Reset))
        {
            LogCodeSkipped(logger, purpose, hasAccount ? "already_signed_up" : "no_account");
            return;
        }

        var latest = await auth.LatestCodeAsync(employee.Id, purpose, cancellationToken);
        if (latest?.CreatedAt > now - ResendAfter
            || await auth.CountCodesSinceAsync(employee.Id, now.AddHours(-1), cancellationToken) >= MaxCodesPerHour)
        {
            LogCodeSkipped(logger, purpose, "rate_limited");
            return;
        }

        latest?.Expire(now);
        var code = SecretHelper.NewCode();
        var id = Guid.CreateVersion7();
        auth.Add(VerificationCode.Create(id, employee.Id, purpose, HashCode(id, code, address), now));
        await auth.SaveChangesAsync(cancellationToken);

        _ = SendInBackgroundAsync(employee.EmployeeId, address, purpose, code, arabic);
    }

    private async Task SendInBackgroundAsync(string employeeId, string address, CodePurpose purpose, string code, bool arabic)
    {
        try
        {
            await email.SendCodeAsync(employeeId, address, purpose, code, arabic, CancellationToken.None);
        }
#pragma warning disable CA1031 // A failed send must not crash the process; it is logged.
        catch (Exception exception)
#pragma warning restore CA1031
        {
            LogSendFailed(logger, exception, purpose);
        }
    }

    public async Task<TicketResponse> VerifyCodeAsync(VerifyCodeRequest request, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var purpose = ParsePurpose(request.Purpose);
        var employee = await auth.FindEmployeeAsync(EmployeeRules.NormalizeEmployeeId(request.EmployeeId), cancellationToken);
        var address = employee is null ? null : await CodeAddressAsync(employee, request.Email, purpose, cancellationToken);
        if (employee is null || address is null)
        {
            throw WrongCode;
        }

        var code = await auth.LatestCodeAsync(employee.Id, purpose, cancellationToken) ?? throw WrongCode;
        if (!code.CanVerify(now))
        {
            throw Expired;
        }

        if (!SecretHelper.HashEquals(HashCode(code.Id, request.Code, address), code.CodeHash))
        {
            code.RecordWrongAttempt();
            await auth.SaveChangesAsync(cancellationToken);
            throw WrongCode;
        }

        var ticket = SecretHelper.NewToken();
        code.Verify(SecretHelper.Hash(ticket), now);

        // The code reached this inbox, so it is theirs: keep it when the roster had no email.
        employee.ClaimWorkEmail(address);
        await auth.SaveChangesAsync(cancellationToken);
        return new TicketResponse(ticket);
    }

    public async Task<SignInResponse> CreateAccountAsync(
        TicketPasswordRequest request,
        string deviceName,
        CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        await RequireStrongPasswordAsync(request.Password, cancellationToken);
        var ticket = await UseTicketAsync(request.Ticket, CodePurpose.SignUp, now, cancellationToken);
        if (await auth.AccountExistsAsync(ticket.EmployeeId, cancellationToken))
        {
            throw Expired;
        }

        var created = Account.Create(ticket.EmployeeId, PasswordHasher.Hash(request.Password), now);
        if (await auth.FindEmployeeAsync(ticket.EmployeeId, cancellationToken) is { AdminOnSignUp: true } employee)
        {
            created.MakeAdmin();
            employee.SetAdminOnSignUp(false);
        }

        auth.Add(created);
        await auth.SaveChangesAsync(cancellationToken);

        var account = await auth.FindAccountAsync(ticket.EmployeeId, cancellationToken) ?? throw Expired;
        return await StartSessionAsync(account, deviceName, adminOnly: false, now, cancellationToken);
    }

    public async Task ResetPasswordAsync(TicketPasswordRequest request, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        await RequireStrongPasswordAsync(request.Password, cancellationToken);
        var ticket = await UseTicketAsync(request.Ticket, CodePurpose.Reset, now, cancellationToken);
        var account = await auth.FindAccountAsync(ticket.EmployeeId, cancellationToken) ?? throw Expired;

        account.ChangePassword(PasswordHasher.Hash(request.Password), now);
        await auth.SaveChangesAsync(cancellationToken);
        await auth.RevokeDevicesAsync(account.Id, keepDeviceId: null, now, cancellationToken);
        await realtime.SendToUserAsync(ticket.EmployeeId, RealtimeHub.SessionEndedEvent, new { reason = "passwordReset" }, cancellationToken);
    }

    public async Task ChangePasswordAsync(
        Guid employeeId,
        Guid deviceId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        // Re-entering the password is throttled like sign-in, so a stolen session can't guess it.
        var key = $"account:{employeeId}";
        await throttle.ThrowIfBlockedAsync(key, cancellationToken);
        var account = await auth.FindAccountAsync(employeeId, cancellationToken) ?? throw Invalid;
        if (!PasswordHasher.Verify(request.Current, account.PasswordHash))
        {
            await throttle.RecordFailureAsync(key, cancellationToken);
            throw Invalid;
        }

        await RequireStrongPasswordAsync(request.Next, cancellationToken);
        account.ChangePassword(PasswordHasher.Hash(request.Next), now);
        await auth.SaveChangesAsync(cancellationToken);
        await auth.RevokeDevicesAsync(account.Id, deviceId, now, cancellationToken);
    }

    public async Task<int> SignOutOtherDevicesAsync(Guid employeeId, Guid deviceId, CancellationToken cancellationToken)
    {
        var account = await auth.FindAccountAsync(employeeId, cancellationToken) ?? throw Invalid;
        var others = await auth.ActiveDeviceIdsAsync(account.Id, cancellationToken);
        var ended = await auth.RevokeDevicesAsync(account.Id, deviceId, clock.GetUtcNow(), cancellationToken);
        // Drop the cached "still signed in" answers, so their next request fails at once.
        foreach (var other in others.Where(id => id != deviceId))
        {
            sessionGuard.Forget(other);
        }

        return ended;
    }

    public async Task<SignInResponse> RefreshAsync(string refreshToken, bool adminOnly, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var token = await auth.FindRefreshTokenAsync(SecretHelper.Hash(refreshToken), cancellationToken) ?? throw Invalid;
        var device = token.Device;

        if (token.UsedAt is not null || !await auth.TryUseRefreshTokenAsync(token.Id, now, cancellationToken))
        {
            // A used token came back: it may have been stolen, so end the whole session.
            device.Revoke(now);
            await auth.SaveChangesAsync(cancellationToken);
            LogReuse(logger, device.Id);
            throw Invalid;
        }

        if (token.ExpiresAt <= now || device.RevokedAt is not null
            || (adminOnly && (device.Account.Role != AccountRole.Admin || !device.IsAdminSession)))
        {
            throw Invalid;
        }

        device.Touch(now);
        var session = tokens.Issue(device.Account, device, now, adminOnly);
        await auth.SaveChangesAsync(cancellationToken);
        return session;
    }

    public async Task SignOutAsync(Guid deviceId, CancellationToken cancellationToken)
    {
        var device = await auth.FindDeviceAsync(deviceId, cancellationToken);
        device?.Revoke(clock.GetUtcNow());
        await auth.SaveChangesAsync(cancellationToken);
        sessionGuard.Forget(deviceId);
    }

    public async Task SignOutAsync(string refreshToken, CancellationToken cancellationToken)
    {
        var token = await auth.FindRefreshTokenAsync(SecretHelper.Hash(refreshToken), cancellationToken);
        token?.Device.Revoke(clock.GetUtcNow());
        await auth.SaveChangesAsync(cancellationToken);
    }

    public Task<IReadOnlyList<DeviceResponse>> ListDevicesAsync(
        Guid employeeId,
        Guid currentDeviceId,
        CancellationToken cancellationToken) =>
        auth.ListDevicesAsync(employeeId, currentDeviceId, cancellationToken);

    public async Task RemoveDeviceAsync(Guid employeeId, Guid deviceId, CancellationToken cancellationToken)
    {
        var device = await auth.FindDeviceAsync(deviceId, cancellationToken);
        if (device is null || device.Account.EmployeeId != employeeId || device.RevokedAt is not null)
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.DeviceNotFound);
        }

        device.Revoke(clock.GetUtcNow());
        await auth.SaveChangesAsync(cancellationToken);
        sessionGuard.Forget(deviceId);
        await realtime.SendToDeviceAsync(deviceId, RealtimeHub.SessionEndedEvent, new { reason = "signedOut" }, cancellationToken);
    }

    public async Task SetPushTokenAsync(Guid deviceId, string? token, string? language, CancellationToken cancellationToken)
    {
        var device = await auth.FindDeviceAsync(deviceId, cancellationToken);
        if (device is null || device.RevokedAt is not null)
        {
            throw AppException.NotFound(AppConstants.ErrorCodes.DeviceNotFound);
        }

        if (token is not null)
        {
            // A phone keeps its token across sign-outs and reinstalls: it belongs only to the session using it now,
            // so another account's old session on the same phone never gets this person's pushes.
            await auth.ClearPushTokenAsync(token, deviceId, cancellationToken);
        }

        device.SetPush(token, language);
        await auth.SaveChangesAsync(cancellationToken);
    }

    public async Task<SignInResponse> StartSessionAsync(
        Account account,
        string deviceName,
        bool adminOnly,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var device = Device.Create(account.Id, deviceName, now, adminOnly);
        if (adminOnly)
        {
            device.MarkStepUp(now);
        }

        auth.Add(device);
        var session = tokens.Issue(account, device, now, adminOnly);
        await auth.SaveChangesAsync(cancellationToken);
        return session;
    }

    private async Task<VerificationCode> UseTicketAsync(
        string ticket,
        CodePurpose purpose,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var code = await auth.FindByTicketAsync(SecretHelper.Hash(ticket), cancellationToken);
        if (code is null || code.Purpose != purpose || !code.IsTicketValid(now))
        {
            throw Expired;
        }

        code.UseTicket(now);
        return code;
    }

    private async Task RequireStrongPasswordAsync(string password, CancellationToken cancellationToken)
    {
        if (!PasswordRules.IsAcceptable(password))
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.WeakPassword);
        }

        if (await breached.IsBreachedAsync(password, cancellationToken))
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BreachedPassword);
        }
    }

    private static CodePurpose ParsePurpose(string value) => value == "reset" ? CodePurpose.Reset : CodePurpose.SignUp;

    /// <summary>The address is part of the hash, so a code only verifies with the inbox it went to.</summary>
    private static string HashCode(Guid id, string code, string address) => SecretHelper.Hash($"{id}:{code}:{address}");

    /// <summary>
    /// Where this employee's code goes, or null if the typed address is not allowed. With a roster
    /// email it must match it. Without one (the roster had none), a sign-up may use any address at
    /// the work domain that no other employee has; a reset needs the address saved at sign-up.
    /// </summary>
    private async Task<string?> CodeAddressAsync(Employee employee, string typed, CodePurpose purpose, CancellationToken cancellationToken)
    {
        if (employee.WorkEmail is { } roster)
        {
            if (workEmail.Matches(roster, typed))
            {
                return workEmail.AddressFor(roster);
            }

            LogEmailRejected(logger, "not_the_roster_email");
            return null;
        }

        if (purpose != CodePurpose.SignUp)
        {
            LogEmailRejected(logger, "no_saved_email");
            return null;
        }

        if (workEmail.OwnAddress(typed) is not { } own)
        {
            LogEmailRejected(logger, "not_at_work_domain");
            return null;
        }

        if (await auth.WorkEmailTakenAsync(own, employee.Id, cancellationToken))
        {
            LogEmailRejected(logger, "used_by_another_employee");
            return null;
        }

        return own;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "The {Purpose} code email could not be sent")]
    private static partial void LogSendFailed(ILogger logger, Exception exception, CodePurpose purpose);

    [LoggerMessage(Level = LogLevel.Information, Message = "Email not accepted: {Detail}")]
    private static partial void LogEmailRejected(ILogger logger, string detail);

    [LoggerMessage(Level = LogLevel.Information, Message = "No {Purpose} code sent: {Reason}")]
    private static partial void LogCodeSkipped(ILogger logger, CodePurpose purpose, string reason);

    [LoggerMessage(Level = LogLevel.Warning, Message = "A used refresh token was presented; device {DeviceId} was signed out")]
    private static partial void LogReuse(ILogger logger, Guid deviceId);
}
