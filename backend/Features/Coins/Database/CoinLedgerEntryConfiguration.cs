using CgbSteps.Api.Features.Coins.Entities;
using CgbSteps.Api.Features.Employees.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Coins.Database;

public sealed class CoinLedgerEntryConfiguration : IEntityTypeConfiguration<CoinLedgerEntry>
{
    public void Configure(EntityTypeBuilder<CoinLedgerEntry> builder)
    {
        builder.ToTable("coin_ledger", t => t.HasCheckConstraint("ck_coin_ledger_amount", "amount <> 0 AND balance_after >= 0"));
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Kind).HasConversion<string>().HasMaxLength(30);
        builder.Property(e => e.Subject).HasMaxLength(120);
        builder.Property(e => e.Ref).HasMaxLength(120);
        builder.Property(e => e.Seq).UseIdentityAlwaysColumn();
        builder.HasIndex(e => new { e.EmployeeId, e.Seq });
        builder.HasIndex(e => new { e.EmployeeId, e.Kind, e.Ref }).IsUnique();
        builder.HasOne<Employee>().WithMany().HasForeignKey(e => e.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}
