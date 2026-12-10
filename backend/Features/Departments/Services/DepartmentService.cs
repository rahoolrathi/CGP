using CgbSteps.Api.Common.Caching;
using Microsoft.Extensions.Caching.Hybrid;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Departments.Dtos;
using CgbSteps.Api.Features.Departments.Entities;
using CgbSteps.Api.Features.Departments.Interfaces;

namespace CgbSteps.Api.Features.Departments.Services;

public sealed class DepartmentService(IDepartmentRepository departments, HybridCache cache, TimeProvider clock) : IDepartmentService
{
    public Task<IReadOnlyList<DepartmentResponse>> ListAsync(bool includeHidden, CancellationToken cancellationToken) =>
        departments.ListAsync(includeHidden, cancellationToken);

    public async Task SetHiddenAsync(Guid id, bool hidden, CancellationToken cancellationToken)
    {
        var department = await departments.GetByIdAsync(id, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.DepartmentNotFound);
        department.SetHidden(hidden);
        await departments.SaveChangesAsync(cancellationToken);
        // Rankings are rebuilt by the next refresh; drop cached boards so nothing stale shows.
        await cache.RemoveByTagAsync(CacheKeys.RankingsTag, cancellationToken);
    }

    public async Task<DepartmentResponse> CreateAsync(
        CreateDepartmentRequest request,
        CancellationToken cancellationToken)
    {
        var name = request.Name.Trim();

        if (await departments.NameExistsAsync(name, cancellationToken))
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.DepartmentExists);
        }

        var department = Department.Create(name, clock.GetUtcNow());
        departments.Add(department);
        await departments.SaveChangesAsync(cancellationToken);
        await cache.RemoveByTagAsync(CacheKeys.RankingsTag, cancellationToken);

        return new DepartmentResponse(department.Id, department.Name, 0, department.CreatedAt);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var department = await departments.GetByIdAsync(id, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.DepartmentNotFound);

        if (await departments.HasEmployeesAsync(id, cancellationToken))
        {
            throw AppException.Conflict(AppConstants.ErrorCodes.DepartmentHasEmployees);
        }

        departments.Remove(department);
        await departments.SaveChangesAsync(cancellationToken);
        await cache.RemoveByTagAsync(CacheKeys.RankingsTag, cancellationToken);
    }
}
