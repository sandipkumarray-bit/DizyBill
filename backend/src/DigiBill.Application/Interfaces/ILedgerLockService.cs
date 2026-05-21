using DigiBill.Application.DTOs.LedgerLock;

namespace DigiBill.Application.Interfaces;

public interface ILedgerLockService
{
    Task<List<LedgerLockDto>> GetMineAsync(CancellationToken ct = default);
    Task<List<LedgerLockDto>> GetForSupplierAsync(Guid supplierId, CancellationToken ct = default);
    Task<LedgerLockDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<LedgerLockWithOtpDto> RequestAsync(RequestLockDto dto, CancellationToken ct = default);
    Task<LedgerLockDto> ConfirmAsync(ConfirmLockDto dto, CancellationToken ct = default);
    Task<LedgerLockWithOtpDto> RegenerateOtpAsync(Guid id, CancellationToken ct = default);
}
