// Heuristic parser for Tesseract.recognize() output.
// Extracts supplier name, bill number, dates, totals, and line items.
//
// Returns: {
//   supplierName: string|null,
//   billNumber:   string|null,
//   billDate:     ISO string|null,
//   dueDate:      ISO string|null,
//   gstNumber:    string|null,
//   total:        number|null,
//   tax:          number|null,
//   discount:     number|null,
//   items:        [{ productName, unit, quantity, unitPrice }, ...]
// }

const KEYWORDS_TOTAL    = /\b(grand\s*total|net\s*total|net\s*amount|amount\s*payable|total\s*amount|total)\b/i;
const KEYWORDS_TAX      = /\b(gst|cgst|sgst|igst|tax|vat)\b/i;
const KEYWORDS_DISCOUNT = /\b(discount|less|rebate)\b/i;
const KEYWORDS_DUE      = /\b(due\s*date|due\s*on|pay\s*by)\b/i;
const KEYWORDS_BILL     = /\b(?:invoice|bill|inv|order|po|ref|receipt)\s*(?:no\.?|#|number)?\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-\/]{2,20})/i;
const KEYWORDS_GST      = /\b([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[0-9A-Z]{1}Z[0-9A-Z]{1})\b/;

const SKIP_FOR_NAME = /^(tax\s*invoice|invoice|bill|cash\s*memo|original|duplicate|estimate|quotation)/i;

export function parseBillText(text) {
  const out = {
    supplierName: null,
    billNumber: null,
    billDate: null,
    dueDate: null,
    gstNumber: null,
    total: null,
    tax: null,
    discount: null,
    items: [],
  };
  if (!text) return out;

  const rawLines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim());
  const lines = rawLines.filter(Boolean);

  // 1) Supplier name — first non-trivial line that isn't a heading or all digits
  for (const line of lines.slice(0, 6)) {
    if (line.length < 3 || line.length > 60) continue;
    if (SKIP_FOR_NAME.test(line)) continue;
    if (/^[\d\s\-\/.,:#]+$/.test(line)) continue;
    if (KEYWORDS_BILL.test(line)) continue;
    out.supplierName = line.replace(/[*_]+/g, '').trim();
    break;
  }

  // 2) Bill number
  for (const line of lines) {
    const m = line.match(KEYWORDS_BILL);
    if (m) { out.billNumber = m[1].toUpperCase(); break; }
  }

  // 3) GST number
  const gstMatch = text.match(KEYWORDS_GST);
  if (gstMatch) out.gstNumber = gstMatch[1];

  // 4) Dates — distinguish bill date from due date
  const dateRegexAll = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b|\b(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/g;
  const dates = [];
  for (const m of text.matchAll(dateRegexAll)) {
    const iso = normalizeDate(m);
    if (iso) dates.push({ iso, index: m.index ?? 0 });
  }
  // due date — find a date on a line containing "due"
  for (const line of lines) {
    if (!KEYWORDS_DUE.test(line)) continue;
    const m = [...line.matchAll(dateRegexAll)][0];
    if (m) {
      const iso = normalizeDate(m);
      if (iso) { out.dueDate = iso; break; }
    }
  }
  // bill date — first date that isn't the due date
  for (const d of dates) {
    if (d.iso !== out.dueDate) { out.billDate = d.iso; break; }
  }

  // 5) Total
  out.total = pickAmount(lines, KEYWORDS_TOTAL);

  // 6) Tax
  out.tax = pickAmount(lines, KEYWORDS_TAX);

  // 7) Discount
  out.discount = pickAmount(lines, KEYWORDS_DISCOUNT);

  // 8) Fallback total: largest decimal number in the text
  if (out.total == null) {
    const all = [...text.matchAll(/\b\d{1,3}(?:,\d{3})*\.\d{1,2}\b|\b\d{2,}\.\d{1,2}\b/g)]
      .map((m) => Number(m[0].replace(/,/g, '')))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (all.length) out.total = Math.max(...all);
  }

  // 9) Line items — lines with "<name> <qty> x <price>" or "<name> <qty> @ <price>"
  out.items = extractLineItems(lines);

  return out;
}

function normalizeDate(m) {
  try {
    let y, mm, d;
    if (m[4]) { y = m[4]; mm = m[5]; d = m[6]; }
    else      { d = m[1]; mm = m[2]; y = m[3]; }
    if (String(y).length === 2) y = '20' + y;
    const yy = String(y).padStart(4, '0');
    const mo = String(mm).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    const dt = new Date(`${yy}-${mo}-${dd}`);
    if (isNaN(dt.getTime())) return null;
    // sanity: ignore future years > 5 years out or past years < 2000
    const yr = dt.getFullYear();
    if (yr < 2000 || yr > new Date().getFullYear() + 5) return null;
    return `${yy}-${mo}-${dd}`;
  } catch { return null; }
}

function pickAmount(lines, keyword) {
  // Scan from the bottom up — totals usually live near the end of a bill.
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!keyword.test(line)) continue;
    const nums = [...line.matchAll(/\b\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?\b/g)]
      .map((m) => Number(m[0].replace(/,/g, '')))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length) return nums[nums.length - 1];
  }
  return null;
}

/**
 * Extract structured line items. Looks for patterns like:
 *   "Basmati Rice 5 kg 120.00 600.00"
 *   "Sugar 10 x 45 = 450"
 *   "Tea  2 @ 250"
 */
function extractLineItems(lines) {
  const items = [];
  const itemRegex = /^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:(kg|g|ltr|l|ml|pcs|nos|pkt|box|dz|dozen|m|cm))?\s*(?:[x@*]|[xX])?\s*(\d+(?:[.,]\d+)?)\b/;

  for (const line of lines) {
    // Skip lines that are obviously headers/totals
    if (KEYWORDS_TOTAL.test(line) || KEYWORDS_TAX.test(line) || KEYWORDS_DISCOUNT.test(line)) continue;
    if (/\b(sub\s*total|amount|balance|advance|paid|received)\b/i.test(line)) continue;
    if (line.length < 6) continue;

    const m = line.match(itemRegex);
    if (!m) continue;

    const productName = m[1].replace(/[*_•\-]+/g, '').trim();
    const quantity = Number(m[2]);
    const unit = m[3] || null;
    const unitPrice = Number(String(m[4]).replace(/,/g, ''));

    // Filter junk: name too short, qty=0, price=0 or > 1e7
    if (productName.length < 2) continue;
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice > 1e7) continue;
    // Filter rows that look like a date
    if (/^\d{1,2}[\/\-.]\d/.test(productName)) continue;

    items.push({ productName, unit, quantity, unitPrice });
  }

  // Dedupe by name (Tesseract often double-reads lines)
  const seen = new Set();
  return items.filter((it) => {
    const key = it.productName.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 50);
}
