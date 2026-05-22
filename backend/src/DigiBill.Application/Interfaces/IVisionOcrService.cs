using DigiBill.Application.DTOs.Ocr;

namespace DigiBill.Application.Interfaces;

/// <summary>
/// Vision-LLM-backed OCR. Returns structured bill data including handwriting,
/// stamps, mixed languages — anything Tesseract can't handle.
/// </summary>
public interface IVisionOcrService
{
    /// <summary>True when an API key + provider are configured.</summary>
    bool IsAvailable { get; }
    string ProviderName { get; }

    /// <summary>
    /// Send the raw image bytes to the vision provider and return structured fields.
    /// Throws if IsAvailable is false. Returns null fields where the model is unsure.
    /// </summary>
    Task<OcrExtractResultDto> ExtractAsync(byte[] imageBytes, string contentType, CancellationToken ct = default);
}
