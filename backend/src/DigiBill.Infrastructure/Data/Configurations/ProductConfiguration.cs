using DigiBill.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DigiBill.Infrastructure.Data.Configurations;

public class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("Products");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Name).IsRequired().HasMaxLength(200);
        builder.Property(p => p.Sku).HasMaxLength(80);
        builder.Property(p => p.Category).HasMaxLength(100);
        builder.Property(p => p.Unit).HasMaxLength(40);
        builder.Property(p => p.StockQuantity).HasPrecision(18, 3);
        builder.Property(p => p.ReorderLevel).HasPrecision(18, 3);
        builder.Property(p => p.LastPurchasePrice).HasPrecision(18, 2);
        builder.Property(p => p.SellingPrice).HasPrecision(18, 2);

        builder.HasIndex(p => new { p.UserId, p.Name });
        builder.HasIndex(p => new { p.UserId, p.Sku });

        builder.HasOne(p => p.User)
            .WithMany(u => u.Products)
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasQueryFilter(p => !p.IsDeleted);
    }
}
