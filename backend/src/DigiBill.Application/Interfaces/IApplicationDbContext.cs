using DigiBill.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Interfaces;

public interface IApplicationDbContext
{
    DbSet<User> Users { get; }
    DbSet<Supplier> Suppliers { get; }
    DbSet<Bill> Bills { get; }
    DbSet<BillItem> BillItems { get; }
    DbSet<Payment> Payments { get; }

    DbSet<Product> Products { get; }
    DbSet<Sale> Sales { get; }
    DbSet<SaleItem> SaleItems { get; }
    DbSet<LedgerLock> LedgerLocks { get; }
    DbSet<Notification> Notifications { get; }
    DbSet<SupplierLink> SupplierLinks { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
