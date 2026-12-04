using CgbSteps.Api.Features.Activity.Dtos;
using CgbSteps.Api.Features.Activity.Entities;

namespace CgbSteps.Api.Features.Activity.Interfaces;

public interface IActivityRepository
{
    Task<List<DailyActivity>> GetDaysAsync(
        Guid employeeId,
        IReadOnlyCollection<DateOnly> dates,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<ActivityDayResponse>> ListAsync(
        Guid employeeId,
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken cancellationToken);

    void Add(DailyActivity activity);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
