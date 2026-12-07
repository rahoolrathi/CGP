using CgbSteps.Api.Features.Auth.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CgbSteps.Api.Features.Auth.Database;

public sealed class DeviceConfiguration : IEntityTypeConfiguration<Device>
{
    public void Configure(EntityTypeBuilder<Device> builder)
    {
        builder.HasKey(d => d.Id);
        builder.Property(d => d.Name).HasMaxLength(Device.NameMaxLength).IsRequired();
        builder.HasIndex(d => d.AccountId);
        builder.Property(d => d.PushToken).HasMaxLength(Device.PushTokenMaxLength);
        builder.Property(d => d.PushLanguage).HasMaxLength(2);
        builder.HasIndex(d => d.PushToken);

        builder.HasOne(d => d.Account)
            .WithMany()
            .HasForeignKey(d => d.AccountId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
