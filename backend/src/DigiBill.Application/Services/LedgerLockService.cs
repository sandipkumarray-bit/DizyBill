using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.LedgerLock;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class LedgerLockService : ILedgerLockService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IPasswordHasher _hasher;
    private readonly IMapper _mapper;

    public LedgerLockService(
        IApplicationDbContext db,
        ICurrentUserService currentUser,
        IPasswordHasher hasher,
        IMapper mapper)
    {
        _db = db;
        _currentUser = currentUser;
        _hasher = hasher;
        _mapper = mapper;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    public async Task<List<LedgerLockDto>> GetMineAsync(CancellationToken ct = default)
    {
        var userId = UserId;
        var role = await GetUserRoleAsync(userId, ct);

        IQueryable<LedgerLock> query;
        if (role == UserRole.Supplier)
        {
            // Get locks where the supplier entity in the shopkeeper's ledger is linked to this supplier user.
            var supplierIds = await _db.SupplierLinks
                .Where(l => l.SupplierUserId == userId && l.Status == SupplierLinkStatus.Active && l.SupplierEntityId != null)
                .Select(l => l.SupplierEntityId!.Value)
                .ToListAsync(ct);
            query = _db.LedgerLocks.AsNoTracking()
                .Where(l => !l.IsDeleted && supplierIds.Contains(l.SupplierId));
        }
        else
        {
            query = _db.LedgerLocks.AsNoTracking()
                .Where(l => l.UserId == userId && !l.IsDeleted);
        }

        var locks = await query
            .Include(l => l.Supplier)
            .OrderByDescending(l => l.Year).ThenByDescending(l => l.Month)
            .ToListAsync(ct);
        return locks.Select(ToDto).ToList();
    }

    public async Task<List<LedgerLockDto>> GetForSupplierAsync(Guid supplierId, CancellationToken ct = default)
    {
        var userId = UserId;
        var locks = await _db.LedgerLocks.AsNoTracking()
            .Include(l => l.Supplier)
            .Where(l => l.UserId == userId && l.SupplierId == supplierId && !l.IsDeleted)
            .OrderByDescending(l => l.Year).ThenByDescending(l => l.Month)
            .ToListAsync(ct);
        return locks.Select(ToDto).ToList();
    }

    public async Task<LedgerLockDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var lockRec = await LoadLockForUser(id, userId, ct);
        return ToDto(lockRec);
    }

    public async Task<LedgerLockWithOtpDto> RequestAsync(RequestLockDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        if (dto.Month is < 1 or > 12) throw new AppException("Month must be between 1 and 12.");
        if (dto.Year < 2000 || dto.Year > DateTime.UtcNow.Year + 1) throw new AppException("Invalid year.");

        var supplier = await _db.Suppliers
            .FirstOrDefaultAsync(s => s.Id == dto.SupplierId && s.UserId == userId && !s.IsDeleted, ct)
            ?? throw new NotFoundException("Supplier not found.");

        var existing = await _db.LedgerLocks
            .FirstOrDefaultAsync(l => l.UserId == userId && l.SupplierId == dto.SupplierId
                && l.Year == dto.Year && l.Month == dto.Month && !l.IsDeleted, ct);
        if (existing != null && existing.ShopkeeperConfirmed && existing.SupplierConfirmed)
            throw new AppException("Ledger period is already locked.", 409);

        // Compute totals for the period
        var start = new DateTime(dto.Year, dto.Month, 1);
        var end = start.AddMonths(1);
        var periodBills = await _db.Bills.AsNoTracking()
            .Where(b => b.UserId == userId && b.SupplierId == dto.SupplierId && !b.IsDeleted
                && b.BillDate >= start && b.BillDate < end)
            .ToListAsync(ct);
        var totalLocked = periodBills.Sum(b => b.TotalAmount);
        var totalPaidAtLock = periodBills.Sum(b => b.AmountPaid);

        var otp = GenerateOtp();
        var otpHash = _hasher.Hash(otp);
        var otpExpires = DateTime.UtcNow.AddHours(24);

        LedgerLock lockRec;
        if (existing != null)
        {
            lockRec = existing;
            lockRec.TotalLocked = totalLocked;
            lockRec.TotalPaidAtLock = totalPaidAtLock;
            lockRec.OtpHash = otpHash;
            lockRec.OtpExpiresAt = otpExpires;
            lockRec.ShopkeeperConfirmed = true; // requester (shopkeeper) auto-confirms
            lockRec.SupplierConfirmed = false;
            lockRec.Notes = dto.Notes ?? lockRec.Notes;
            lockRec.UpdatedAt = DateTime.UtcNow;
        }
        else
        {
            lockRec = new LedgerLock
            {
                UserId = userId,
                SupplierId = dto.SupplierId,
                Year = dto.Year,
                Month = dto.Month,
                TotalLocked = totalLocked,
                TotalPaidAtLock = totalPaidAtLock,
                ShopkeeperConfirmed = true,
                SupplierConfirmed = false,
                OtpHash = otpHash,
                OtpExpiresAt = otpExpires,
                Notes = dto.Notes
            };
            _db.LedgerLocks.Add(lockRec);
        }

        // Notify linked supplier user (if any)
        var supplierLink = await _db.SupplierLinks
            .FirstOrDefaultAsync(l => l.ShopkeeperUserId == userId && l.SupplierEntityId == dto.SupplierId
                && l.Status == SupplierLinkStatus.Active, ct);
        if (supplierLink != null)
        {
            _db.Notifications.Add(new Notification
            {
                UserId = supplierLink.SupplierUserId,
                Type = NotificationType.LedgerLockRequest,
                Title = $"Ledger lock requested ({GetMonthLabel(dto.Year, dto.Month)})",
                Message = $"Shopkeeper requested to lock ledger for {GetMonthLabel(dto.Year, dto.Month)}. Total: ₹{totalLocked:F2}, paid: ₹{totalPaidAtLock:F2}. Confirm with the OTP they share.",
                Link = "/supplier/locks",
                RelatedEntityId = lockRec.Id
            });
        }

        await _db.SaveChangesAsync(ct);
        var dtoOut = _mapper.Map<LedgerLockWithOtpDto>(ToDto(lockRec));
        dtoOut.Otp = otp;
        return dtoOut;
    }

    public async Task<LedgerLockDto> ConfirmAsync(ConfirmLockDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var role = await GetUserRoleAsync(userId, ct);

        var lockRec = await _db.LedgerLocks
            .Include(l => l.Supplier)
            .FirstOrDefaultAsync(l => l.Id == dto.LockId && !l.IsDeleted, ct)
            ?? throw new NotFoundException("Ledger lock not found.");

        if (string.IsNullOrEmpty(lockRec.OtpHash))
            throw new AppException("No active OTP for this lock.");
        if (lockRec.OtpExpiresAt.HasValue && lockRec.OtpExpiresAt < DateTime.UtcNow)
            throw new AppException("OTP has expired. Please regenerate.");
        if (!_hasher.Verify(dto.Otp.Trim(), lockRec.OtpHash))
            throw new AppException("Invalid OTP.");

        bool isShopkeeper = lockRec.UserId == userId;
        bool isSupplier = false;
        if (!isShopkeeper)
        {
            // Supplier-side confirmation: user must be linked supplier
            isSupplier = await _db.SupplierLinks.AnyAsync(l =>
                l.SupplierUserId == userId && l.SupplierEntityId == lockRec.SupplierId
                && l.Status == SupplierLinkStatus.Active, ct);
        }

        if (!isShopkeeper && !isSupplier)
            throw new UnauthorizedException();

        if (isShopkeeper) lockRec.ShopkeeperConfirmed = true;
        if (isSupplier) lockRec.SupplierConfirmed = true;
        lockRec.UpdatedAt = DateTime.UtcNow;

        if (lockRec.ShopkeeperConfirmed && lockRec.SupplierConfirmed)
        {
            lockRec.LockedAt = DateTime.UtcNow;
            lockRec.OtpHash = null;
            lockRec.OtpExpiresAt = null;

            var start = new DateTime(lockRec.Year, lockRec.Month, 1);
            var end = start.AddMonths(1);
            var bills = await _db.Bills
                .Where(b => b.UserId == lockRec.UserId && b.SupplierId == lockRec.SupplierId
                    && !b.IsDeleted && b.BillDate >= start && b.BillDate < end)
                .ToListAsync(ct);
            foreach (var b in bills)
            {
                b.IsLocked = true;
                b.UpdatedAt = DateTime.UtcNow;
            }

            _db.Notifications.Add(new Notification
            {
                UserId = lockRec.UserId,
                Type = NotificationType.LedgerLockConfirmed,
                Title = $"Ledger locked: {GetMonthLabel(lockRec.Year, lockRec.Month)}",
                Message = $"Ledger for {lockRec.Supplier?.Name ?? "supplier"} ({GetMonthLabel(lockRec.Year, lockRec.Month)}) is now locked. {bills.Count} bill(s) frozen.",
                Link = "/locks",
                RelatedEntityId = lockRec.Id
            });
            // Find supplier-side user
            var supplierLink = await _db.SupplierLinks
                .FirstOrDefaultAsync(l => l.ShopkeeperUserId == lockRec.UserId && l.SupplierEntityId == lockRec.SupplierId
                    && l.Status == SupplierLinkStatus.Active, ct);
            if (supplierLink != null)
            {
                _db.Notifications.Add(new Notification
                {
                    UserId = supplierLink.SupplierUserId,
                    Type = NotificationType.LedgerLockConfirmed,
                    Title = $"Ledger confirmed: {GetMonthLabel(lockRec.Year, lockRec.Month)}",
                    Message = $"Ledger for {GetMonthLabel(lockRec.Year, lockRec.Month)} is now locked. Total ₹{lockRec.TotalLocked:F2}.",
                    Link = "/supplier/locks",
                    RelatedEntityId = lockRec.Id
                });
            }
        }

        await _db.SaveChangesAsync(ct);
        return ToDto(lockRec);
    }

    public async Task<LedgerLockWithOtpDto> RegenerateOtpAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var lockRec = await _db.LedgerLocks
            .Include(l => l.Supplier)
            .FirstOrDefaultAsync(l => l.Id == id && l.UserId == userId && !l.IsDeleted, ct)
            ?? throw new NotFoundException("Ledger lock not found.");

        if (lockRec.ShopkeeperConfirmed && lockRec.SupplierConfirmed)
            throw new AppException("Lock is already finalised.");

        var otp = GenerateOtp();
        lockRec.OtpHash = _hasher.Hash(otp);
        lockRec.OtpExpiresAt = DateTime.UtcNow.AddHours(24);
        lockRec.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        var dtoOut = _mapper.Map<LedgerLockWithOtpDto>(ToDto(lockRec));
        dtoOut.Otp = otp;
        return dtoOut;
    }

    private async Task<LedgerLock> LoadLockForUser(Guid id, Guid userId, CancellationToken ct)
    {
        var role = await GetUserRoleAsync(userId, ct);
        var lockRec = await _db.LedgerLocks.AsNoTracking()
            .Include(l => l.Supplier)
            .FirstOrDefaultAsync(l => l.Id == id && !l.IsDeleted, ct)
            ?? throw new NotFoundException("Ledger lock not found.");

        if (lockRec.UserId == userId) return lockRec;

        if (role == UserRole.Supplier)
        {
            var linked = await _db.SupplierLinks.AnyAsync(l =>
                l.SupplierUserId == userId && l.SupplierEntityId == lockRec.SupplierId
                && l.Status == SupplierLinkStatus.Active, ct);
            if (linked) return lockRec;
        }
        throw new UnauthorizedException();
    }

    private async Task<UserRole> GetUserRoleAsync(Guid userId, CancellationToken ct)
    {
        var user = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UnauthorizedException();
        return user.Role;
    }

    private static LedgerLockDto ToDto(LedgerLock l) => new()
    {
        Id = l.Id,
        SupplierId = l.SupplierId,
        SupplierName = l.Supplier?.Name ?? "",
        Year = l.Year,
        Month = l.Month,
        TotalLocked = l.TotalLocked,
        TotalPaidAtLock = l.TotalPaidAtLock,
        ShopkeeperConfirmed = l.ShopkeeperConfirmed,
        SupplierConfirmed = l.SupplierConfirmed,
        IsLocked = l.ShopkeeperConfirmed && l.SupplierConfirmed,
        OtpExpiresAt = l.OtpExpiresAt,
        LockedAt = l.LockedAt,
        Notes = l.Notes,
        CreatedAt = l.CreatedAt
    };

    private static string GenerateOtp() => Random.Shared.Next(100000, 1000000).ToString();

    private static string GetMonthLabel(int year, int month) =>
        new DateTime(year, month, 1).ToString("MMMM yyyy");
}
