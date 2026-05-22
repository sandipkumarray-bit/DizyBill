using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Ocr;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DigiBill.API.Controllers;

[ApiController]
[Route("api/ocr")]
[Authorize]
public class OcrController : ControllerBase
{
    private readonly IVisionOcrService _vision;
    private readonly ILogger<OcrController> _logger;

    public OcrController(IVisionOcrService vision, ILogger<OcrController> logger)
    {
        _vision = vision;
        _logger = logger;
    }

    /// <summary>
    /// Frontend checks this on bill-form mount. If VisionAvailable=true it sends
    /// the image to /extract; otherwise it runs Tesseract locally.
    /// </summary>
    [HttpGet("capabilities")]
    public ActionResult<ApiResponse<OcrCapabilitiesDto>> Capabilities()
    {
        return Ok(ApiResponse<OcrCapabilitiesDto>.SuccessResponse(new OcrCapabilitiesDto
        {
            VisionAvailable = _vision.IsAvailable,
            Provider = _vision.ProviderName,
        }));
    }

    /// <summary>
    /// Vision-LLM extraction. Accepts an image upload, returns structured bill fields.
    /// Returns 503 if vision is not configured — frontend should then fall back to Tesseract.
    /// </summary>
    [HttpPost("extract")]
    [RequestSizeLimit(15_000_000)]  // 15 MB ceiling
    public async Task<IActionResult> Extract(IFormFile file, CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            return BadRequest(ApiResponse<object>.FailResponse("No file uploaded."));

        if (!_vision.IsAvailable)
            return StatusCode(503, ApiResponse<object>.FailResponse("Vision OCR is not configured on this server."));

        try
        {
            await using var ms = new MemoryStream();
            await file.CopyToAsync(ms, ct);
            var bytes = ms.ToArray();

            var result = await _vision.ExtractAsync(bytes, file.ContentType ?? "image/jpeg", ct);
            return Ok(ApiResponse<OcrExtractResultDto>.SuccessResponse(result, $"Extracted via {result.Engine}"));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Vision OCR extraction failed");
            return StatusCode(502, ApiResponse<object>.FailResponse("Vision OCR call failed. Please retry or fill manually."));
        }
    }
}
