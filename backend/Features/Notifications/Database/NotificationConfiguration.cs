using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Notifications.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Notifications.Database;

public sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("notifications");
        builder.HasKey(n => n.Id);
        builder.Property(n => n.Type).HasConversion<string>().HasMaxLength(30);
        builder.Property(n => n.ParamsJson).HasColumnType("jsonb");
        builder.Property(n => n.ActorInitials).HasMaxLength(3);
        builder.Property(n => n.TargetId).HasMaxLength(64);
        builder.HasIndex(n => new { n.EmployeeId, n.CreatedAt });
        builder.HasIndex(n => n.CreatedAt);
        builder.HasOne<Employee>().WithMany().HasForeignKey(n => n.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class NotificationPreferencesConfiguration : IEntityTypeConfiguration<NotificationPreferences>
{
    public void Configure(EntityTypeBuilder<NotificationPreferences> builder)
    {
        builder.ToTable("notification_preferences");
        builder.HasKey(p => p.EmployeeId);
        builder.HasOne<Employee>().WithOne().HasForeignKey<NotificationPreferences>(p => p.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}
