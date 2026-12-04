using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Support.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Support.Database;

public sealed class SupportReportConfiguration : IEntityTypeConfiguration<SupportReport>
{
    public void Configure(EntityTypeBuilder<SupportReport> builder)
    {
        builder.ToTable("support_reports");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Seq).UseIdentityAlwaysColumn().HasIdentityOptions(startValue: 1000);
        builder.HasIndex(r => r.Seq).IsUnique();
        builder.HasIndex(r => new { r.EmployeeId, r.CreatedAt });
        builder.Property(r => r.Category).HasConversion<string>().HasMaxLength(10);
        builder.Property(r => r.Message).HasMaxLength(500);
        builder.Property(r => r.DeviceApp).HasMaxLength(20);
        builder.Property(r => r.DeviceBuild).HasMaxLength(20);
        builder.Property(r => r.DeviceOs).HasMaxLength(20);
        builder.Ignore(r => r.Ticket);
        builder.HasOne<Employee>().WithMany().HasForeignKey(r => r.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}
