using DigiBill.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DigiBill.Infrastructure.Data.Configurations;

public class SupplierLinkConfiguration : IEntityTypeConfiguration<SupplierLink>
{
    public void Configure(EntityTypeBuilder<SupplierLink> builder)
    {
        builder.ToTable("SupplierLinks");
        builder.HasKey(l => l.Id);
        builder.Property(l => l.Status).HasConversion<int>();
        builder.Property(l => l.Message).HasMaxLength(500);

        builder.HasIndex(l => new { l.SupplierUserId, l.ShopkeeperUserId }).IsUnique();
        builder.HasIndex(l => l.ShopkeeperUserId);
        builder.HasIndex(l => l.SupplierUserId);

        builder.HasOne(l => l.SupplierUser)
            .WithMany()
            .HasForeignKey(l => l.SupplierUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.ShopkeeperUser)
            .WithMany()
            .HasForeignKey(l => l.ShopkeeperUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.SupplierEntity)
            .WithMany()
            .HasForeignKey(l => l.SupplierEntityId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasQueryFilter(l => !l.IsDeleted);
    }
}
