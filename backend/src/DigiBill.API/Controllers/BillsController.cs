using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Bill;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize]
[Route("api/bills")]
public class BillsController : ControllerBase
{
    private readonly IBillService _service;
    private readonly IFileStorageService _fileStorage;

    public BillsController(IBillService service, IFileStorageService fileStorage)
    {
        _service = service;
        _fileStorage = fileStorage;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] Guid? supplierId = null,
        [FromQuery] PaymentStatus? status = null,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        CancellationToken ct = default)
    {
        var data = await _service.GetAllAsync(page, pageSize, search, supplierId, status, from, to, ct);
        return Ok(ApiResponse<PagedResult<BillListItemDto>>.SuccessResponse(data));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var data = await _service.GetByIdAsync(id, ct);
        return Ok(ApiResponse<BillDto>.SuccessResponse(data));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateBillDto dto, CancellationToken ct)
    {
        var data = await _service.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = data.Id }, ApiResponse<BillDto>.SuccessResponse(data, "Bill created."));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateBillDto dto, CancellationToken ct)
    {
        var data = await _service.UpdateAsync(id, dto, ct);
        return Ok(ApiResponse<BillDto>.SuccessResponse(data, "Bill updated."));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _service.DeleteAsync(id, ct);
        return Ok(ApiResponse.Ok("Bill deleted."));
    }

    [HttpPost("upload-image")]
    [RequestSizeLimit(10_000_000)]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadImage([FromForm] BillImageUploadDto form, CancellationToken ct)
    {
        var file = form?.File;
        if (file is null || file.Length == 0)
            return BadRequest(ApiResponse.Fail("No file provided."));
        var allowed = new[] { ".jpg", ".jpeg", ".png", ".webp", ".pdf" };
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!allowed.Contains(ext))
            return BadRequest(ApiResponse.Fail("Unsupported file type."));

        using var stream = file.OpenReadStream();
        var path = await _fileStorage.SaveAsync(stream, file.FileName, "uploads/bills", ct);
        return Ok(ApiResponse<object>.SuccessResponse(new { url = path }, "Uploaded."));
    }
}

public class BillImageUploadDto
{
    public IFormFile? File { get; set; }
}
