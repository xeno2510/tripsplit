import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  isValidJoinCode,
  isValidUpiId,
  normalizeJoinCode,
  safeDecodeSegment,
  sanitizeCsvCell,
  sanitizeSingleLine,
} from './sanitize';

describe('Security & Sanitization Utilities', () => {
  it('escapes HTML / XSS payloads safely', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
    expect(escapeHtml("Jaipur & 'Amer'")).toBe('Jaipur &amp; &#39;Amer&#39;');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('strips ASCII control characters and caps length in single-line text', () => {
    expect(sanitizeSingleLine('Hotel\r\nInjection\tTest\u0000!')).toBe('Hotel Injection Test !');
    expect(sanitizeSingleLine('   padded   words  ')).toBe('padded words');
    expect(sanitizeSingleLine('a'.repeat(120), 20)).toHaveLength(20);
  });

  it('neutralizes CSV spreadsheet formula injection (OWASP CWE-1236)', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(sanitizeCsvCell('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
    expect(sanitizeCsvCell('+HYPERLINK("http://evil")')).toBe('"\'+HYPERLINK(""http://evil"")"');
    expect(sanitizeCsvCell('-2+3*cmd|calc')).toBe("'-2+3*cmd|calc");
    expect(sanitizeCsvCell('@SUM(1+1)')).toBe("'@SUM(1+1)");
    expect(sanitizeCsvCell('\t=1+1')).toBe("'\t=1+1");
  });

  it('preserves benign numeric values and RFC-4180 quotes commas/newlines', () => {
    expect(sanitizeCsvCell(333.34)).toBe('333.34');
    expect(sanitizeCsvCell(-125.5)).toBe('-125.5');
    expect(sanitizeCsvCell('-125.50')).toBe('-125.50');
    expect(sanitizeCsvCell('Dinner, Jaipur')).toBe('"Dinner, Jaipur"');
    expect(sanitizeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
    expect(sanitizeCsvCell('Said "hi"')).toBe('"Said ""hi"""');
    expect(sanitizeCsvCell(true)).toBe('true');
    expect(sanitizeCsvCell(null)).toBe('');
  });

  it('validates Indian UPI VPA formats strictly', () => {
    expect(isValidUpiId('aman.sharma@okaxis')).toBe(true);
    expect(isValidUpiId('neha_99@ybl')).toBe(true);
    expect(isValidUpiId('user-1@okhdfcbank')).toBe(true);
    expect(isValidUpiId('')).toBe(false);
    expect(isValidUpiId('not-a-upi')).toBe(false);
    expect(isValidUpiId('a@b')).toBe(false);
    expect(isValidUpiId('bad id@okaxis')).toBe(false);
    expect(isValidUpiId('javascript:alert(1)@ok')).toBe(false);
  });

  it('normalizes and validates join codes safely', () => {
    expect(normalizeJoinCode(' raj-2026! ')).toBe('RAJ2026');
    expect(isValidJoinCode('RAJ2026')).toBe(true);
    expect(isValidJoinCode('goa2')).toBe(true);
    expect(isValidJoinCode('ab')).toBe(false);
    expect(normalizeJoinCode('A'.repeat(40))).toHaveLength(16);
  });

  it('decodes malformed URI segments without throwing URIError', () => {
    expect(safeDecodeSegment('RAJ%202026')).toBe('RAJ 2026');
    expect(safeDecodeSegment('%E0%A4%A')).toBe('%E0%A4%A');
  });
});
