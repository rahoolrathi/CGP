using CgbSteps.Api.Features.Auth.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Auth.Database;

public sealed class AdminMfaConfiguration : IEntityTypeConfiguration<AdminMfa>
{
    public void Configure(EntityTypeBuilder<AdminMfa> builder)
    {
        builder.ToTable("admin_mfa");
        builder.HasKey(m => m.AccountId);
        builder.Property(m => m.SecretCipher).HasMaxLength(200);
        builder.HasOne<Account>().WithOne().HasForeignKey<AdminMfa>(m => m.AccountId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class RecoveryCodeConfiguration : IEntityTypeConfiguration<RecoveryCode>
{
    public void Configure(EntityTypeBuilder<RecoveryCode> builder)
    {
        builder.ToTable("admin_recovery_codes");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.CodeHash).HasMaxLength(64);
        builder.HasIndex(c => c.AccountId);
        builder.HasOne<Account>().WithMany().HasForeignKey(c => c.AccountId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class MfaChallengeConfiguration : IEntityTypeConfiguration<MfaChallenge>
{
    public void Configure(EntityTypeBuilder<MfaChallenge> builder)
    {
        builder.ToTable("admin_mfa_challenges");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.TicketHash).HasMaxLength(64);
        builder.HasIndex(c => c.TicketHash).IsUnique();
        builder.HasOne<Account>().WithMany().HasForeignKey(c => c.AccountId).OnDelete(DeleteBehavior.Cascade);
    }
}
