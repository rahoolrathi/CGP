using CgbSteps.Api.Features.Announcements.Entities;
using CgbSteps.Api.Features.Employees.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Announcements.Database;

public sealed class AnnouncementConfiguration : IEntityTypeConfiguration<Announcement>
{
    public void Configure(EntityTypeBuilder<Announcement> builder)
    {
        builder.ToTable("announcements");
        builder.HasKey(a => a.Id);
        builder.Property(a => a.TitleEn).HasMaxLength(80);
        builder.Property(a => a.TitleAr).HasMaxLength(80);
        builder.Property(a => a.BodyEn).HasMaxLength(600);
        builder.Property(a => a.BodyAr).HasMaxLength(600);
        builder.HasIndex(a => new { a.PublishedAt, a.PublishAt });
        builder.HasIndex(a => a.VisibleUntil);
    }
}

public sealed class AnnouncementReceiptConfiguration : IEntityTypeConfiguration<AnnouncementReceipt>
{
    public void Configure(EntityTypeBuilder<AnnouncementReceipt> builder)
    {
        builder.ToTable("announcement_receipts");
        builder.HasKey(r => new { r.AnnouncementId, r.EmployeeId });
        builder.HasIndex(r => r.EmployeeId);
        builder.HasOne<Announcement>().WithMany().HasForeignKey(r => r.AnnouncementId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(r => r.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}
