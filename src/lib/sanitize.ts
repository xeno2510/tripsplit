/**
 * Pure input validation & output encoding utilities.
 * Zero DOM dependencies so every guard works identically in browser and Node/Vitest.
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes HTML special characters to neutralize XSS when constructing markup strings. */
export function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/** Replaces ASCII control characters (0x00–0x1F, 0x7F) with spaces without control regexes. */
function replaceControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    out += code <= 0x1f || code === 0x7f ? ' ' : input[i];
  }
  return out;
}

/**
 * Strips ASCII control characters (except spaces) and trims user text before embedding
 * into deep links (e.g., UPI URIs) or single-line labels.
 */
export function sanitizeSingleLine(value: string | null | undefined, maxLength = 200): string {
  return replaceControlChars(String(value ?? ''))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * RFC-4180 CSV cell encoding with OWASP CWE-1236 spreadsheet formula injection mitigation.
 * Cells starting with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with a
 * single quote so Excel / Google Sheets treat them as inert text (negative numbers excepted).
 */
export function sanitizeCsvCell(val: string | number | boolean | null | undefined): string {
  if (typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  let str = String(val ?? '');
  const trimmedStart = str.replace(/^ +/, '');
  const isPlainSignedNumber = /^[+-]?\d+(\.\d+)?$/.test(trimmedStart);
  if (!isPlainSignedNumber && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const UPI_VPA_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/;

/** Validates an Indian UPI Virtual Payment Address (e.g., `aman.sharma@okaxis`). */
export function isValidUpiId(upiId: string | null | undefined): boolean {
  const cleaned = String(upiId ?? '').trim();
  return UPI_VPA_REGEX.test(cleaned);
}

/** Normalizes a trip join code to uppercase alphanumeric characters. */
export function normalizeJoinCode(code: string | null | undefined): string {
  return String(code ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16);
}

/** Validates join code length and character set. */
export function isValidJoinCode(code: string | null | undefined): boolean {
  const norm = normalizeJoinCode(code);
  return norm.length >= 4 && norm.length <= 16;
}

/** Safe URL segment decoding that never throws on malformed percent-encoding. */
export function safeDecodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
