using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Features.Challenges.Entities;
using CgbSteps.Api.Features.Departments.Entities;
using CgbSteps.Api.Features.Employees.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Challenges.Database;

public sealed class ChallengeConfiguration : IEntityTypeConfiguration<Challenge>
{
    public void Configure(EntityTypeBuilder<Challenge> builder)
    {
        builder.ToTable("challenges");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Kind).HasConversion<string>().HasMaxLength(20);
        builder.Property(c => c.TitleEn).HasMaxLength(80);
        builder.Property(c => c.TitleAr).HasMaxLength(80);
        builder.Property(c => c.Theme).HasMaxLength(10);
        builder.Property(c => c.Icon).HasMaxLength(12);
        builder.Property(c => c.EmblemText).HasMaxLength(3);
        builder.Property(c => c.Unlock).HasMaxLength(80);
        builder.Property(c => c.Route).HasJsonColumn();
        builder.Property(c => c.Rewards).HasJsonColumn();
        builder.HasIndex(c => new { c.EndsOn, c.SettledAt });
    }
}

public sealed class ChallengeParticipantConfiguration : IEntityTypeConfiguration<ChallengeParticipant>
{
    public void Configure(EntityTypeBuilder<ChallengeParticipant> builder)
    {
        builder.ToTable("challenge_participants");
        builder.HasKey(p => p.Id);
        builder.HasIndex(p => new { p.ChallengeId, p.EmployeeId }).IsUnique();
        builder.HasIndex(p => new { p.EmployeeId });
        builder.HasOne<Challenge>().WithMany().HasForeignKey(p => p.ChallengeId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(p => p.EmployeeId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Department>().WithMany().HasForeignKey(p => p.DepartmentId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class ChallengeReminderConfiguration : IEntityTypeConfiguration<ChallengeReminder>
{
    public void Configure(EntityTypeBuilder<ChallengeReminder> builder)
    {
        builder.ToTable("challenge_reminders");
        builder.HasKey(r => new { r.ChallengeId, r.EmployeeId });
        builder.HasOne<Challenge>().WithMany().HasForeignKey(r => r.ChallengeId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(r => r.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class ChallengeStandingConfiguration : IEntityTypeConfiguration<ChallengeStanding>
{
    public void Configure(EntityTypeBuilder<ChallengeStanding> builder)
    {
        builder.ToTable("challenge_standings");
        builder.HasKey(s => new { s.ChallengeId, s.DepartmentId });
        builder.HasOne<Challenge>().WithMany().HasForeignKey(s => s.ChallengeId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Department>().WithMany().HasForeignKey(s => s.DepartmentId).OnDelete(DeleteBehavior.Cascade);
    }
}
