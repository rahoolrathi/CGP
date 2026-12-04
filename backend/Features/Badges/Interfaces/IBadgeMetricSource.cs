using CgbSteps.Api.Features.Badges.Entities;

namespace CgbSteps.Api.Features.Badges.Interfaces;

/// <summary>Reports badge metrics a feature owns (steps, challenges, kudos) for a set of employees.</summary>
public interface IBadgeMetricSource
{
    Task<Dictionary<(Guid EmployeeId, BadgeMetric Metric), long>> ReadAsync(IReadOnlyCollection<Guid> employeeIds, CancellationToken cancellationToken);
}
