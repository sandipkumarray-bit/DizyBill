namespace DigiBill.Application.DTOs.Ocr;

/// <summary>
/// Structured result returned by the vision OCR pipeline.
/// All fields are best-effort — caller MUST review before saving.
/// </summary>
public class OcrExtractResultDto
{
    public string? SupplierName { get; set; }
    public string? BillNumber { get; set; }
    public string? BillDate { get; set; }        // ISO yyyy-MM-dd
    public string? DueDate { get; set; }         // ISO yyyy-MM-dd
    public decimal? TotalAmount { get; set; }
    public decimal? TaxAmount { get; set; }
    public decimal? DiscountAmount { get; set; }
    public string? GstNumber { get; set; }
    public List<OcrLineItemDto> Items { get; set; } = new();

    /// <summary>"claude-vision" or "tesseract-fallback" — tells the UI which engine ran.</summary>
    public string Engine { get; set; } = "tesseract-fallback";
    /// <summary>Overall confidence 0..1 (claude returns 0.9+; tesseract fallback returns 0).</summary>
    public double Confidence { get; set; }
    /// <summary>Raw OCR text (handy for debugging in dev).</summary>
    public string? RawText { get; set; }
}

public class OcrLineItemDto
{
    public string ProductName { get; set; } = string.Empty;
    public string? Unit { get; set; }
    public decimal Quantity { get; set; } = 1;
    public decimal UnitPrice { get; set; }
}

/// <summary>
/// Returned by GET /api/ocr/capabilities — lets the frontend decide whether to call
/// the server-side vision endpoint or fall back to local Tesseract preprocessing.
/// </summary>
public class OcrCapabilitiesDto
{
    public bool VisionAvailable { get; set; }
    public string Provider { get; set; } = "none";
}
