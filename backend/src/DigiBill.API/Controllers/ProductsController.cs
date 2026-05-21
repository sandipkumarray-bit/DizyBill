using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Product;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly IProductService _service;

    public ProductsController(IProductService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] string? search = null,
        [FromQuery] string? category = null,
        CancellationToken ct = default)
    {
        var data = await _service.GetAllAsync(search, category, ct);
        return Ok(ApiResponse<List<ProductDto>>.SuccessResponse(data));
    }

    [HttpGet("low-stock")]
    public async Task<IActionResult> LowStock(CancellationToken ct)
    {
        var data = await _service.GetLowStockAsync(ct);
        return Ok(ApiResponse<List<ProductDto>>.SuccessResponse(data));
    }

    [HttpGet("categories")]
    public async Task<IActionResult> Categories(CancellationToken ct)
    {
        var data = await _service.GetCategoriesAsync(ct);
        return Ok(ApiResponse<List<string>>.SuccessResponse(data));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var data = await _service.GetByIdAsync(id, ct);
        return Ok(ApiResponse<ProductDto>.SuccessResponse(data));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateProductDto dto, CancellationToken ct)
    {
        var data = await _service.CreateAsync(dto, ct);
        return Ok(ApiResponse<ProductDto>.SuccessResponse(data, "Product created."));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateProductDto dto, CancellationToken ct)
    {
        var data = await _service.UpdateAsync(id, dto, ct);
        return Ok(ApiResponse<ProductDto>.SuccessResponse(data, "Product updated."));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _service.DeleteAsync(id, ct);
        return Ok(ApiResponse.Ok("Product deleted."));
    }

    [HttpPost("{id:guid}/adjust-stock")]
    public async Task<IActionResult> AdjustStock(Guid id, [FromBody] StockAdjustmentDto dto, CancellationToken ct)
    {
        var data = await _service.AdjustStockAsync(id, dto, ct);
        return Ok(ApiResponse<ProductDto>.SuccessResponse(data, "Stock adjusted."));
    }
}
