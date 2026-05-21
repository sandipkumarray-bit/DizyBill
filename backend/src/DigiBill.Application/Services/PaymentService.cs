using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Payment;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class PaymentService : IPaymentService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IMapper _mapper;
    private readonly ICacheInvalidator _cache;

    public PaymentService(IApplicationDbContext db, ICurrentUserService currentUser, IMapper mapper, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _mapper = mapper;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    private void InvalidateUserAggregates(Guid userId)
    {
        _cache.Invalidate(ICacheInvalidator.UserTag(userId, "dashboard"));
        _cache.Invalidate(ICacheInvalidator.UserTag(userId, "supplier-dashboard"));
    }

    public async Task<List<PaymentDto>> GetByBillAsync(Guid billId, CancellationToken ct = default)
    {
        var userId = UserId;
        var bill = await _db.Bills.AsNoTracking()
            .FirstOrDefaultAsync(b => b.Id == billId && b.UserId == userId && !b.IsDeleted, ct)
            ?? throw new NotFoundException("Bill not found.");

        var payments = await _db.Payments.AsNoTracking()
            .Include(p => p.Bill).ThenInclude(b => b!.Supplier)
            .Where(p => p.BillId == billId)
            .OrderByDescending(p => p.PaymentDate)
            .ToListAsync(ct);

        return _mapper.Map<List<PaymentDto>>(payments);
    }

    public async Task<PaymentDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var payment = await _db.Payments.AsNoTracking()
            .Include(p => p.Bill).ThenInclude(b => b!.Supplier)
            .FirstOrDefaultAsync(p => p.Id == id && p.Bill!.UserId == userId, ct)
            ?? throw new NotFoundException("Payment not found.");
        return _mapper.Map<PaymentDto>(payment);
    }

    public async Task<(PaymentDto Payment, PaymentVerificationResponseDto? Otp)> CreateAsync(
        CreatePaymentDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var bill = await _db.Bills
            .Include(b => b.Supplier)
            .FirstOrDefaultAsync(b => b.Id == dto.BillId && b.UserId == userId && !b.IsDeleted, ct)
            ?? throw new NotFoundException("Bill not found.");

        if (dto.Amount <= 0)
            throw new AppException("Payment amount must be greater than zero.");

        var amountDue = bill.TotalAmount - bill.AmountPaid;
        if (dto.Amount > amountDue)
            throw new AppException($"Payment exceeds amount due ({amountDue:F2}).");

        var requiresVerification = dto.PaymentMethod == PaymentMethod.Cash;

        var payment = new Payment
        {
            BillId = bill.Id,
            Amount = dto.Amount,
            PaymentDate = dto.PaymentDate,
            PaymentMethod = dto.PaymentMethod,
            ReferenceNumber = dto.ReferenceNumber,
            Notes = dto.Notes,
            IsVerified = !requiresVerification
        };

        PaymentVerificationResponseDto? otpResponse = null;
        if (requiresVerification)
        {
            payment.VerificationOtp = GenerateOtp();
            payment.OtpGeneratedAt = DateTime.UtcNow;
            payment.OtpExpiresAt = DateTime.UtcNow.AddMinutes(10);

            otpResponse = new PaymentVerificationResponseDto
            {
                PaymentId = payment.Id,
                Otp = payment.VerificationOtp,
                ExpiresAt = payment.OtpExpiresAt.Value,
                Message = "Share this OTP with the supplier. Verification required to close the payment."
            };
        }
        else
        {
            ApplyPaymentToBill(bill, payment.Amount);
        }

        _db.Payments.Add(payment);
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);

        var dtoOut = await GetByIdAsync(payment.Id, ct);
        return (dtoOut, otpResponse);
    }

    public async Task<PaymentDto> VerifyAsync(VerifyPaymentDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var payment = await _db.Payments
            .Include(p => p.Bill)
            .FirstOrDefaultAsync(p => p.Id == dto.PaymentId && p.Bill!.UserId == userId, ct)
            ?? throw new NotFoundException("Payment not found.");

        if (payment.IsVerified)
            throw new AppException("Payment is already verified.");
        if (string.IsNullOrEmpty(payment.VerificationOtp))
            throw new AppException("This payment does not require verification.");
        if (payment.OtpExpiresAt.HasValue && payment.OtpExpiresAt.Value < DateTime.UtcNow)
            throw new AppException("OTP has expired. Please regenerate.");
        if (!string.Equals(payment.VerificationOtp, dto.Otp.Trim(), StringComparison.Ordinal))
            throw new AppException("Invalid OTP.");

        payment.IsVerified = true;
        payment.VerifiedAt = DateTime.UtcNow;
        payment.VerificationOtp = null;
        ApplyPaymentToBill(payment.Bill!, payment.Amount);

        var billForNotify = await _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .FirstOrDefaultAsync(b => b.Id == payment.BillId, ct);
        _db.Notifications.Add(new Notification
        {
            UserId = userId,
            Type = NotificationType.PaymentReceived,
            Title = $"Payment verified: {billForNotify?.BillNumber}",
            Message = $"₹{payment.Amount:F2} payment to {billForNotify?.Supplier?.Name ?? "supplier"} is now verified.",
            Link = $"/bills/{payment.BillId}",
            RelatedEntityId = payment.BillId
        });

        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
        return await GetByIdAsync(payment.Id, ct);
    }

    public async Task<PaymentVerificationResponseDto> ResendOtpAsync(Guid paymentId, CancellationToken ct = default)
    {
        var userId = UserId;
        var payment = await _db.Payments
            .Include(p => p.Bill)
            .FirstOrDefaultAsync(p => p.Id == paymentId && p.Bill!.UserId == userId, ct)
            ?? throw new NotFoundException("Payment not found.");

        if (payment.IsVerified)
            throw new AppException("Payment is already verified.");
        if (payment.PaymentMethod != PaymentMethod.Cash)
            throw new AppException("OTP is only applicable to cash payments.");

        payment.VerificationOtp = GenerateOtp();
        payment.OtpGeneratedAt = DateTime.UtcNow;
        payment.OtpExpiresAt = DateTime.UtcNow.AddMinutes(10);
        await _db.SaveChangesAsync(ct);

        return new PaymentVerificationResponseDto
        {
            PaymentId = payment.Id,
            Otp = payment.VerificationOtp,
            ExpiresAt = payment.OtpExpiresAt.Value,
            Message = "A new OTP has been generated."
        };
    }

    public async Task<PaymentDto> PayNowAsync(PayNowRequestDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var bill = await _db.Bills
            .Include(b => b.Supplier)
            .FirstOrDefaultAsync(b => b.Id == dto.BillId && b.UserId == userId && !b.IsDeleted, ct)
            ?? throw new NotFoundException("Bill not found.");

        if (bill.IsLocked)
            throw new AppException("Bill is locked. Payments are disabled inside locked ledger periods.", 409);
        if (dto.Amount <= 0)
            throw new AppException("Payment amount must be greater than zero.");

        var amountDue = bill.TotalAmount - bill.AmountPaid;
        if (dto.Amount > amountDue)
            throw new AppException($"Payment exceeds amount due ({amountDue:F2}).");

        var payment = new Payment
        {
            BillId = bill.Id,
            Amount = dto.Amount,
            PaymentDate = DateTime.UtcNow,
            PaymentMethod = PaymentMethod.Upi,
            ReferenceNumber = string.IsNullOrWhiteSpace(dto.GatewayReference)
                ? $"txn_{Guid.NewGuid():N}"
                : dto.GatewayReference,
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? "Pay Now (simulated gateway)" : dto.Notes,
            IsVerified = true,
            VerifiedAt = DateTime.UtcNow
        };

        ApplyPaymentToBill(bill, payment.Amount);
        _db.Payments.Add(payment);

        // Optional: emit a PaymentReceived notification
        _db.Notifications.Add(new Notification
        {
            UserId = userId,
            Type = NotificationType.PaymentReceived,
            Title = $"Payment recorded: {bill.BillNumber}",
            Message = $"₹{payment.Amount:F2} paid to {bill.Supplier?.Name ?? "supplier"} via Pay Now.",
            Link = $"/bills/{bill.Id}",
            RelatedEntityId = bill.Id
        });

        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
        return await GetByIdAsync(payment.Id, ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var payment = await _db.Payments
            .Include(p => p.Bill)
            .FirstOrDefaultAsync(p => p.Id == id && p.Bill!.UserId == userId, ct)
            ?? throw new NotFoundException("Payment not found.");

        if (payment.IsVerified)
            ReversePaymentFromBill(payment.Bill!, payment.Amount);

        _db.Payments.Remove(payment);
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
    }

    private static void ApplyPaymentToBill(Bill bill, decimal amount)
    {
        bill.AmountPaid += amount;
        bill.UpdatedAt = DateTime.UtcNow;
        if (bill.AmountPaid >= bill.TotalAmount)
            bill.PaymentStatus = PaymentStatus.Paid;
        else if (bill.AmountPaid > 0)
            bill.PaymentStatus = PaymentStatus.PartiallyPaid;
    }

    private static void ReversePaymentFromBill(Bill bill, decimal amount)
    {
        bill.AmountPaid = Math.Max(0, bill.AmountPaid - amount);
        bill.UpdatedAt = DateTime.UtcNow;
        if (bill.AmountPaid <= 0)
            bill.PaymentStatus = PaymentStatus.Pending;
        else if (bill.AmountPaid >= bill.TotalAmount)
            bill.PaymentStatus = PaymentStatus.Paid;
        else
            bill.PaymentStatus = PaymentStatus.PartiallyPaid;
    }

    private static string GenerateOtp()
    {
        return Random.Shared.Next(100000, 1000000).ToString();
    }
}
