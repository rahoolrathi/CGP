using CgbSteps.Api.Features.Rankings.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Rankings.Database;

public sealed class PersonRankingConfiguration : IEntityTypeConfiguration<PersonRanking>
{
    public void Configure(EntityTypeBuilder<PersonRanking> builder)
    {
        builder.ToTable("person_rankings");
        builder.HasKey(r => new { r.Period, r.EmployeeId });
        builder.Property(r => r.Period).HasMaxLength(10);
        builder.HasIndex(r => new { r.Period, r.Rank });
        builder.HasIndex(r => new { r.Period, r.DepartmentId, r.DepartmentRank });
    }
}

public sealed class DepartmentRankingConfiguration : IEntityTypeConfiguration<DepartmentRanking>
{
    public void Configure(EntityTypeBuilder<DepartmentRanking> builder)
    {
        builder.ToTable("department_rankings");
        builder.HasKey(r => new { r.Period, r.DepartmentId });
        builder.Property(r => r.Period).HasMaxLength(10);
    }
}
