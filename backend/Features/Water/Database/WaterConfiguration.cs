using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Water.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Water.Database;

public sealed class WaterEntryConfiguration : IEntityTypeConfiguration<WaterEntry>
{
    public void Configure(EntityTypeBuilder<WaterEntry> builder)
    {
        builder.ToTable("water_entries");
        builder.HasKey(e => e.Id);
        builder.HasIndex(e => new { e.EmployeeId, e.Date });
        builder.HasOne<Employee>().WithMany().HasForeignKey(e => e.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class WaterSettingsConfiguration : IEntityTypeConfiguration<WaterSettings>
{
    public void Configure(EntityTypeBuilder<WaterSettings> builder)
    {
        builder.ToTable("water_settings");
        builder.HasKey(s => s.EmployeeId);
        builder.Property(s => s.ReminderMinutes).HasDefaultValueSql("'{600,720,840,960,1080,1200}'::integer[]");
        builder.HasOne<Employee>().WithMany().HasForeignKey(s => s.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}
