// Tiny CSV builder + browser download. No deps.

/**
 * Convert an array of plain objects to a CSV file and trigger a download.
 * @param {Array<object>} rows
 * @param {Array<{key: string, header: string, format?: (v:any, row:object) => any}>} columns
 * @param {string} filename
 */
export function downloadCsv(rows, columns, filename) {
  const head = columns.map((c) => escape(c.header)).join(',');
  const body = rows
    .map((row) => columns.map((c) => escape(c.format ? c.format(row[c.key], row) : row[c.key])).join(','))
    .join('\n');
  const csv = '﻿' + head + '\n' + body; // BOM so Excel opens UTF-8 correctly

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function escape(v) {
  if (v == null) return '';
  const s = String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
