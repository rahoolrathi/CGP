using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Profile.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Profile.Database;

public sealed class EmployeeProfileConfiguration : IEntityTypeConfiguration<EmployeeProfile>
{
    public void Configure(EntityTypeBuilder<EmployeeProfile> builder)
    {
        builder.ToTable("employee_profiles");
        builder.HasKey(p => p.EmployeeId);
        builder.Property(p => p.Nationality).HasMaxLength(2);
        builder.Property(p => p.Gender).HasMaxLength(10);
        builder.Property(p => p.ActivityLevel).HasMaxLength(10);
        builder.Property(p => p.DailyGoal).HasDefaultValue(EmployeeProfile.DefaultDailyGoal);
        builder.HasIndex(p => p.HideSteps).HasFilter("hide_steps");
        builder.HasOne<Employee>().WithOne().HasForeignKey<EmployeeProfile>(p => p.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}
