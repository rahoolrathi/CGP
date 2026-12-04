using CgbSteps.Api.Features.Employees.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Common.Audit;

public sealed class AuditEntryConfiguration : IEntityTypeConfiguration<AuditEntry>
{
    public void Configure(EntityTypeBuilder<AuditEntry> builder)
    {
        builder.ToTable("audit_log");
        builder.HasKey(a => a.Id);
        builder.Property(a => a.Seq).UseIdentityAlwaysColumn();
        builder.HasIndex(a => a.Seq);
        builder.Property(a => a.Action).HasMaxLength(60).IsRequired();
        builder.Property(a => a.Target).HasMaxLength(100);
        builder.HasOne<Employee>().WithMany().HasForeignKey(a => a.ActorEmployeeId).OnDelete(DeleteBehavior.Restrict);
    }
}
