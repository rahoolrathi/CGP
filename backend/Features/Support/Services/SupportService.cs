using System.Globalization;
using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Exceptions;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Support.Dtos;
using CgbSteps.Api.Features.Support.Entities;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Support.Services;

public sealed class SupportService(AppDbContext db, IConfiguration configuration, TimeProvider clock)
{
    private const int PageSize = 50;

    /// <summary>At most Support:DailyReportLimit (default 5) per employee per Qatar day; then 429 tooMany.</summary>
    public async Task<ReportReceipt> ReportAsync(Guid me, ProblemReport report, CancellationToken cancellationToken)
    {
        var message = TextHelper.Clean(report.Message);
        if (message.Length is < 5 or > 500)
        {
            throw AppException.BadRequest(AppConstants.ErrorCodes.BadRequest);
        }

        var now = clock.GetUtcNow();
        var (start, end) = QatarTimeHelper.DayBoundsUtc(QatarTimeHelper.ToQatarDate(now));
        var limit = configuration.GetValue("Support:DailyReportLimit", 5);
        if (await db.Set<SupportReport>().CountAsync(r => r.EmployeeId == me && r.CreatedAt >= start && r.CreatedAt < end, cancellationToken) >= limit)
        {
            throw new AppException(StatusCodes.Status429TooManyRequests, AppConstants.ErrorCodes.TooMany)
            {
                RetryAfterSeconds = (int)Math.Ceiling((end - now).TotalSeconds),
            };
        }

        var entry = new SupportReport
        {
            EmployeeId = me,
            Category = report.Category,
            Message = message,
            DeviceApp = report.Device?.App,
            DeviceBuild = report.Device?.Build,
            DeviceOs = report.Device?.Os,
            CreatedAt = now,
        };
        db.Add(entry);
        await db.SaveChangesAsync(cancellationToken);
        return new ReportReceipt(entry.Ticket);
    }

    public async Task<SupportPage> ListAsync(bool open, string? cursor, CancellationToken cancellationToken)
    {
        var rows = from r in db.Set<SupportReport>().AsNoTracking()
                   where !open || r.ResolvedAt == null
                   join e in db.Employees on r.EmployeeId equals e.Id
                   select new { Report = r, e.EmployeeId, e.FullName, Department = e.Department.Name };
        if (long.TryParse(cursor, NumberStyles.None, CultureInfo.InvariantCulture, out var after))
        {
            rows = rows.Where(x => x.Report.Seq < after);
        }

        var page = await rows.OrderByDescending(x => x.Report.Seq).Take(PageSize + 1).ToListAsync(cancellationToken);
        var items = page.Take(PageSize).Select(x => new AdminSupportReport(
            x.Report.Id.ToString(), x.Report.Ticket, x.EmployeeId, x.FullName, x.Department, x.Report.Category, x.Report.Message,
            x.Report.DeviceApp is null ? null : new DeviceInfo(x.Report.DeviceApp, x.Report.DeviceBuild ?? string.Empty, x.Report.DeviceOs ?? string.Empty),
            x.Report.CreatedAt, x.Report.ResolvedAt)).ToList();
        return new SupportPage(items, page.Count > PageSize ? page[PageSize - 1].Report.Seq.ToString(CultureInfo.InvariantCulture) : null);
    }

    public async Task ResolveAsync(Guid id, CancellationToken cancellationToken)
    {
        var report = await db.Set<SupportReport>().FirstOrDefaultAsync(r => r.Id == id, cancellationToken)
            ?? throw AppException.NotFound(AppConstants.ErrorCodes.NotFoundCamel);
        report.ResolvedAt ??= clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
    }
}
