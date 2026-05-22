using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using DigiBill.Application.DTOs.Ocr;
using DigiBill.Application.Interfaces;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace DigiBill.Infrastructure.Services;

/// <summary>
/// Calls Anthropic's Messages API with an image attachment and a strict JSON-only
/// prompt. Returns structured bill fields. Handles handwriting, stamps, mixed
/// languages — anything a pure-OCR engine struggles with.
/// </summary>
public sealed class ClaudeVisionOcrService : IVisionOcrService
{
    private readonly HttpClient _http;
    private readonly VisionOcrSettings _settings;
    private readonly ILogger<ClaudeVisionOcrService> _logger;

    public bool IsAvailable =>
        string.Equals(_settings.Provider, "Claude", StringComparison.OrdinalIgnoreCase)
        && !string.IsNullOrWhiteSpace(_settings.ApiKey);

    public string ProviderName => IsAvailable ? "claude-vision" : "none";

    public ClaudeVisionOcrService(
        HttpClient http,
        IOptions<VisionOcrSettings> settings,
        ILogger<ClaudeVisionOcrService> logger)
    {
        _http = http;
        _settings = settings.Value;
        _logger = logger;

        _http.BaseAddress = new Uri("https://api.anthropic.com/");
        _http.Timeout = TimeSpan.FromSeconds(60);
    }

    public async Task<OcrExtractResultDto> ExtractAsync(byte[] imageBytes, string contentType, CancellationToken ct = default)
    {
        if (!IsAvailable)
            throw new InvalidOperationException("Claude vision OCR is not configured.");

        var base64 = Convert.ToBase64String(imageBytes);
        var mediaType = NormalizeMedia(contentType);

        var body = new
        {
            model = _settings.Model ?? "claude-sonnet-4-5",
            max_tokens = 1024,
            messages = new object[]
            {
                new
                {
                    role = "user",
                    content = new object[]
                    {
                        new
                        {
                            type = "image",
                            source = new
                            {
                                type = "base64",
                                media_type = mediaType,
                                data = base64,
                            }
                        },
                        new
                        {
                            type = "text",
                            text = BuildExtractionPrompt(),
                        }
                    }
                }
            }
        };

        using var req = new HttpRequestMessage(HttpMethod.Post, "v1/messages")
        {
            Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json"),
        };
        req.Headers.Add("x-api-key", _settings.ApiKey);
        req.Headers.Add("anthropic-version", "2023-06-01");
        req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        using var resp = await _http.SendAsync(req, ct);
        var text = await resp.Content.ReadAsStringAsync(ct);

        if (!resp.IsSuccessStatusCode)
        {
            _logger.LogWarning("Claude vision returned {Status}: {Body}", resp.StatusCode, text);
            throw new HttpRequestException($"Claude vision call failed ({(int)resp.StatusCode})");
        }

        // Anthropic response shape: { content: [ { type: "text", text: "{...json...}" } ], ... }
        using var doc = JsonDocument.Parse(text);
        var rawModelText = doc.RootElement
            .GetProperty("content")[0]
            .GetProperty("text")
            .GetString() ?? "{}";

        var json = StripCodeFences(rawModelText);
        var parsed = ParseModelJson(json);
        parsed.Engine = "claude-vision";
        parsed.Confidence = 0.92;
        parsed.RawText = rawModelText;
        return parsed;
    }

    private static string NormalizeMedia(string contentType) => contentType?.ToLowerInvariant() switch
    {
        "image/jpeg" or "image/jpg" => "image/jpeg",
        "image/png" => "image/png",
        "image/webp" => "image/webp",
        "image/gif" => "image/gif",
        _ => "image/jpeg",
    };

    private static string StripCodeFences(string s)
    {
        s = s.Trim();
        if (s.StartsWith("```"))
        {
            var firstNl = s.IndexOf('\n');
            if (firstNl > 0) s = s[(firstNl + 1)..];
            if (s.EndsWith("```")) s = s[..^3];
        }
        return s.Trim();
    }

    private static OcrExtractResultDto ParseModelJson(string json)
    {
        var result = new OcrExtractResultDto();
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;

            result.SupplierName = GetStr(root, "supplierName");
            result.BillNumber = GetStr(root, "billNumber");
            result.BillDate = GetStr(root, "billDate");
            result.DueDate = GetStr(root, "dueDate");
            result.GstNumber = GetStr(root, "gstNumber");
            result.TotalAmount = GetDec(root, "totalAmount");
            result.TaxAmount = GetDec(root, "taxAmount");
            result.DiscountAmount = GetDec(root, "discountAmount");

            if (root.TryGetProperty("items", out var items) && items.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in items.EnumerateArray())
                {
                    var line = new OcrLineItemDto
                    {
                        ProductName = GetStr(item, "productName") ?? "",
                        Unit = GetStr(item, "unit"),
                        Quantity = GetDec(item, "quantity") ?? 1m,
                        UnitPrice = GetDec(item, "unitPrice") ?? 0m,
                    };
                    if (!string.IsNullOrWhiteSpace(line.ProductName))
                        result.Items.Add(line);
                }
            }
        }
        catch (JsonException)
        {
            // Model returned non-JSON — leave fields null, caller will fall back to manual entry
        }
        return result;
    }

    private static string? GetStr(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static decimal? GetDec(JsonElement e, string name)
    {
        if (!e.TryGetProperty(name, out var v)) return null;
        return v.ValueKind switch
        {
            JsonValueKind.Number => v.TryGetDecimal(out var d) ? d : null,
            JsonValueKind.String when decimal.TryParse(v.GetString(), System.Globalization.NumberStyles.Any,
                                                       System.Globalization.CultureInfo.InvariantCulture, out var d2) => d2,
            _ => null,
        };
    }

    private static string BuildExtractionPrompt() =>
@"You are an OCR engine for Indian supplier invoices/bills (printed OR handwritten).
Extract every readable field and return STRICT JSON only — no prose, no markdown fences.

JSON schema:
{
  ""supplierName"": string|null,    // name of the seller/supplier at top of bill
  ""billNumber"": string|null,      // invoice/bill number (e.g. ""INV-2024-001"")
  ""billDate"": string|null,        // ISO yyyy-MM-dd
  ""dueDate"": string|null,         // ISO yyyy-MM-dd or null
  ""gstNumber"": string|null,       // 15-char GSTIN if present
  ""totalAmount"": number|null,     // grand total payable, no currency symbol
  ""taxAmount"": number|null,       // total GST/tax if shown separately
  ""discountAmount"": number|null,  // total discount if shown
  ""items"": [
    {
      ""productName"": string,
      ""unit"": string|null,        // ""kg"",""pcs"",""ltr"" etc
      ""quantity"": number,
      ""unitPrice"": number         // per-unit price, NOT line total
    }
  ]
}

Rules:
- If a field is unreadable or absent, use null (NOT empty string, NOT 0).
- For amounts, strip ₹/Rs/INR/commas and return a plain number.
- For dates, normalise to ISO yyyy-MM-dd even if the bill uses dd/mm/yyyy.
- For handwritten bills, do your best — partial extraction is better than refusing.
- Return ONLY the JSON object, nothing else.";
}

public sealed class VisionOcrSettings
{
    public string Provider { get; set; } = "None";   // "Claude" or "None"
    public string ApiKey { get; set; } = "";
    public string? Model { get; set; } = "claude-sonnet-4-5";
}
