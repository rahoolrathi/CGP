using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Auth.Entities;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Auth.Services;
using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Employees.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Profile.Services;

/// <summary>
/// "Delete my account" from the app (Google Play requires it). The person confirms with their
/// password. Their account, devices, sessions, photo and everything they created or logged
/// (steps, water, calories, profile details, kudos, comments, reactions, coins, badges,
/// notifications) are deleted. Only the roster row HR imported stays, reset to how HR sent it,
/// so the person can sign up again later.
/// </summary>
public sealed class AccountDeletionService(
    AppDbContext db,
    ProfileService profiles,
    IEmployeeService employees,
    SignInThrottle throttle,
    TimeProvider clock)
{
    public async Task DeleteAsync(Guid employeeId, string password, CancellationToken cancellationToken)
    {
        // Throttled like sign-in (same counters as change password), so a stolen session can't guess.
        var key = $"account:{employeeId}";
        await throttle.ThrowIfBlockedAsync(key, cancellationToken);
        var account = await db.Accounts.AsNoTracking().FirstOrDefaultAsync(a => a.EmployeeId == employeeId, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.EmployeeNotFound);
        if (!PasswordHasher.Verify(password, account.PasswordHash))
        {
            await throttle.RecordFailureAsync(key, cancellationToken);
            // 400, not 401: a 401 would make the app try to refresh its session.
            throw AppException.BadRequest(AppConstants.ErrorCodes.InvalidCredentials);
        }

        // An admin's actions are in the audit log, which must outlive them: another admin removes them.
        if (account.Role == AccountRole.Admin)
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.AdminCannotSelfDelete);
        }

        var roster = await db.Employees.AsNoTracking().FirstAsync(e => e.Id == employeeId, cancellationToken);
        await profiles.DeletePhotoAsync(employeeId, cancellationToken);

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async ct =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            // Deleting the employee cascades to everything they own, ends their sessions and
            // tells an open app to sign out.
            await employees.DeleteAsync(employeeId, ct);
            db.ChangeTracker.Clear();
            db.Employees.Add(Employee.Create(roster.EmployeeId, roster.FullName, roster.WorkEmail, roster.DepartmentId, clock.GetUtcNow()));
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }, cancellationToken);
    }
}
