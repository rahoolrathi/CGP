using CgbSteps.Api.Common.Data;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Employees.Services;

/// <summary>Run with: dotnet run -- list-non-numeric-ids. Read-only: lists roster IDs that contain anything but digits.</summary>
public sealed partial class ListNonNumericIdsCommand(AppDbContext db, ILogger<ListNonNumericIdsCommand> logger)
{
    public async Task<bool> RunAsync(CancellationToken cancellationToken)
    {
        var ids = await db.Employees.AsNoTracking().Select(e => e.EmployeeId).ToListAsync(cancellationToken);
        var odd = ids.Where(id => !id.All(char.IsAsciiDigit)).Order(StringComparer.Ordinal).ToList();
        var list = string.Join(", ", odd);
        LogResult(logger, ids.Count, odd.Count, list);
        return true;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "{Total} roster IDs; {Count} contain letters or symbols: {Ids}")]
    private static partial void LogResult(ILogger logger, int total, int count, string ids);
}
