using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Rankings.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Rankings.Services;

/// <summary>Reads an employee's place from the precomputed ranking snapshot.</summary>
public sealed class RankLookup(AppDbContext db)
{
    public Task<int?> WeeklyRankAsync(Guid employeeId, CancellationToken cancellationToken) =>
        db.Set<PersonRanking>().AsNoTracking()
            .Where(r => r.Period == RankingPeriods.Week && r.EmployeeId == employeeId)
            .Select(r => (int?)r.Rank)
            .FirstOrDefaultAsync(cancellationToken);
}
