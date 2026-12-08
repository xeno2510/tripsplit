import { CURRENCY_MAP, type CurrencyMeta } from './constants';

export function getCurrencyMeta(code: string): CurrencyMeta {
  return (
    CURRENCY_MAP[code?.toUpperCase()] ?? {
      code: code || 'INR',
      symbol: code || '₹',
      name: code || 'Currency',
      decimals: 2,
      locale: 'en-US',
      approxToINR: 1,
    }
  );
}

export function minorFactor(currency: string): number {
  const d = getCurrencyMeta(currency).decimals;
  return d === 0 ? 1 : 10 ** d;
}

/**
 * Safe string-to-minor-units parser avoiding IEEE-754 float errors
 * e.g. parseMoneyToMinor("19.99", "USD") === 1999 (never 1998)
 */
export function parseMoneyToMinor(raw: string | number, currency = 'INR'): number {
  const meta = getCurrencyMeta(currency);
  const str = String(raw ?? '')
    .replace(/,/g, '')
    .replace(/[^\d.-]/g, '')
    .trim();
  if (!str || str === '-' || str === '.') return 0;
  const neg = str.startsWith('-');
  const unsigned = neg ? str.slice(1) : str;
  const parts = unsigned.split('.');
  const intPart = parts[0] ? parseInt(parts[0], 10) : 0;
  if (!Number.isFinite(intPart)) return 0;

  if (meta.decimals === 0) {
    const val = Math.round(Number(unsigned));
    return Number.isFinite(val) ? (neg ? -val : val) : 0;
  }

  const rawFrac = (parts[1] || '').replace(/\D/g, '');
  const padded = rawFrac.padEnd(meta.decimals + 1, '0');
  const mainFrac = parseInt(padded.slice(0, meta.decimals), 10);
  const roundDigit = parseInt(padded[meta.decimals], 10);
  let total = intPart * 10 ** meta.decimals + mainFrac + (roundDigit >= 5 ? 1 : 0);
  if (neg) total = -total;
  return Number.isSafeInteger(total) ? total : 0;
}

export function minorToInputString(minorUnits: number, currency = 'INR'): string {
  const meta = getCurrencyMeta(currency);
  if (meta.decimals === 0) return String(Math.round(minorUnits));
  const factor = 10 ** meta.decimals;
  const abs = Math.abs(Math.round(minorUnits));
  const whole = Math.floor(abs / factor);
  const frac = String(abs % factor).padStart(meta.decimals, '0');
  const sign = minorUnits < 0 ? '-' : '';
  return frac === '00' ? `${sign}${whole}` : `${sign}${whole}.${frac}`;
}

export interface FormatMoneyOptions {
  signed?: boolean;
  alwaysShowDecimals?: boolean;
  compact?: boolean;
}

export function formatMoney(
  minorUnits: number,
  currency = 'INR',
  options: FormatMoneyOptions = {}
): string {
  const meta = getCurrencyMeta(currency);
  const rounded = Math.round(minorUnits);
  const factor = 10 ** meta.decimals;
  const value = Math.abs(rounded) / factor;
  const hasFraction = meta.decimals > 0 && Math.abs(rounded) % factor !== 0;

  let formatted: string;
  if (options.compact && value >= 100000 && meta.code === 'INR') {
    formatted = `${(value / 100000).toFixed(2).replace(/\.?0+$/, '')}L`;
  } else if (options.compact && value >= 10000) {
    formatted = `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  } else {
    formatted = new Intl.NumberFormat(meta.locale, {
      minimumFractionDigits: options.alwaysShowDecimals ? meta.decimals : hasFraction ? meta.decimals : 0,
      maximumFractionDigits: meta.decimals,
    }).format(value);
  }

  const sign = rounded < 0 ? '−' : options.signed && rounded > 0 ? '+' : '';
  return `${sign}${meta.symbol}${formatted}`;
}

/**
 * Deterministic exact equal split in integer minor units.
 * Distributes remainder (+1 minor unit each) deterministically sorted by memberId
 * so sum(shares) === totalCents ALWAYS with zero penny loss.
 */

export function isoToLocalDate(iso: string | null | undefined): string {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTripDayNumber(dateStr: string, tripStartDate?: string | null): number | null {
  if (!tripStartDate || !dateStr) return null;
  const a = Date.parse(`${tripStartDate.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${dateStr.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.floor((b - a) / 86400000) + 1;
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const clean = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Deterministic Late-Joiner & Early-Leaver eligibility check.
 * - Excludes members whose join date is strictly AFTER spentOn.
 * - Excludes members whose leave date is strictly BEFORE spentOn.
 * - On the exact same day, enforces exact timestamp comparison if hasExplicitTime is true.
 */
