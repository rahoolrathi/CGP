using CgbSteps.Api.Features.Employees.Entities;
using CgbSteps.Api.Features.Kudos.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Kudos.Database;

public sealed class KudosPostConfiguration : IEntityTypeConfiguration<KudosPost>
{
    public void Configure(EntityTypeBuilder<KudosPost> builder)
    {
        builder.ToTable("kudos_posts");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Seq).UseIdentityAlwaysColumn();
        builder.HasIndex(p => p.Seq).IsUnique();
        builder.Property(p => p.Value).HasConversion<string>().HasMaxLength(20);
        builder.Property(p => p.Sticker).HasConversion<string>().HasMaxLength(10);
        builder.Property(p => p.Message).HasMaxLength(280);
        builder.Property(p => p.HiddenReason).HasMaxLength(200);
        builder.HasIndex(p => p.AuthorId);
        builder.HasOne<Employee>().WithMany().HasForeignKey(p => p.AuthorId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class KudosRecipientConfiguration : IEntityTypeConfiguration<KudosRecipient>
{
    public void Configure(EntityTypeBuilder<KudosRecipient> builder)
    {
        builder.ToTable("kudos_recipients");
        builder.HasKey(r => new { r.PostId, r.EmployeeId });
        builder.HasIndex(r => r.EmployeeId);
        builder.HasOne<KudosPost>().WithMany().HasForeignKey(r => r.PostId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(r => r.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class KudosCoinEventConfiguration : IEntityTypeConfiguration<KudosCoinEvent>
{
    public void Configure(EntityTypeBuilder<KudosCoinEvent> builder)
    {
        builder.ToTable("kudos_coin_events");
        builder.HasKey(e => e.Id);
        builder.HasIndex(e => e.PostId);
        builder.HasIndex(e => e.GiverId);
        builder.HasOne<KudosPost>().WithMany().HasForeignKey(e => e.PostId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(e => e.GiverId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class KudosCommentConfiguration : IEntityTypeConfiguration<KudosComment>
{
    public void Configure(EntityTypeBuilder<KudosComment> builder)
    {
        builder.ToTable("kudos_comments");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Text).HasMaxLength(500);
        builder.HasIndex(c => c.PostId);
        builder.HasOne<KudosPost>().WithMany().HasForeignKey(c => c.PostId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(c => c.AuthorId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class KudosReactionConfiguration : IEntityTypeConfiguration<KudosReaction>
{
    public void Configure(EntityTypeBuilder<KudosReaction> builder)
    {
        builder.ToTable("kudos_reactions");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Emoji).HasMaxLength(16);
        builder.HasIndex(r => new { r.PostId, r.CommentId, r.EmployeeId, r.Emoji }).IsUnique().AreNullsDistinct(false);
        builder.HasOne<KudosPost>().WithMany().HasForeignKey(r => r.PostId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<KudosComment>().WithMany().HasForeignKey(r => r.CommentId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(r => r.EmployeeId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class KudosReportConfiguration : IEntityTypeConfiguration<KudosReport>
{
    public void Configure(EntityTypeBuilder<KudosReport> builder)
    {
        builder.ToTable("kudos_reports");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Reason).HasMaxLength(300);
        builder.HasIndex(r => new { r.PostId, r.CommentId, r.ReporterId }).IsUnique().AreNullsDistinct(false);
        builder.HasIndex(r => r.ResolvedAt);
        builder.HasOne<KudosPost>().WithMany().HasForeignKey(r => r.PostId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<KudosComment>().WithMany().HasForeignKey(r => r.CommentId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Employee>().WithMany().HasForeignKey(r => r.ReporterId).OnDelete(DeleteBehavior.Cascade);
    }
}
