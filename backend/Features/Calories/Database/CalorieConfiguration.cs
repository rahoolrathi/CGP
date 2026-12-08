using CgbSteps.Api.Features.Calories.Entities;
using CgbSteps.Api.Features.Employees.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Calories.Database;

public sealed class CalorieEntryConfiguration : IEntityTypeConfiguration<CalorieEntry>
{
    public void Configure(EntityTypeBuilder<CalorieEntry> builder)
    {
        builder.ToTable("calorie_entries");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Kind).HasConversion<string>().HasMaxLength(16);
        builder.Property(e => e.Name).HasMaxLength(CalorieEntry.MaxNameLength);
        builder.HasIndex(e => new { e.EmployeeId, e.Date });
        builder.HasOne<Employee>().WithMany().HasForeignKey(e => e.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class CalorieSettingsConfiguration : IEntityTypeConfiguration<CalorieSettings>
{
    public void Configure(EntityTypeBuilder<CalorieSettings> builder)
    {
        builder.ToTable("calorie_settings");
        builder.HasKey(s => s.EmployeeId);
        builder.Property(s => s.ReminderMinutes).HasDefaultValueSql("'{480,780,1170}'::integer[]");
        builder.HasOne<Employee>().WithMany().HasForeignKey(s => s.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}
