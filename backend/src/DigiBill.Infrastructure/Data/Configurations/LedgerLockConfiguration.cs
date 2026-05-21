using DigiBill.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DigiBill.Infrastructure.Data.Configurations;

public class LedgerLockConfiguration : IEntityTypeConfiguration<LedgerLock>
{
    public void Configure(EntityTypeBuilder<LedgerLock> builder)
    {
        builder.ToTable("LedgerLocks");
        builder.HasKey(l => l.Id);
        builder.Property(l => l.TotalLocked).HasPrecision(18, 2);
        builder.Property(l => l.TotalPaidAtLock).HasPrecision(18, 2);
        builder.Property(l => l.OtpHash).HasMaxLength(200);
        builder.Property(l => l.Notes).HasMaxLength(1000);
        builder.Ignore(l => l.IsLocked);

        builder.HasIndex(l => new { l.UserId, l.SupplierId, l.Year, l.Month }).IsUnique();

        builder.HasOne(l => l.User)
            .WithMany()
            .HasForeignKey(l => l.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Supplier)
            .WithMany()
            .HasForeignKey(l => l.SupplierId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasQueryFilter(l => !l.IsDeleted);
    }
}
