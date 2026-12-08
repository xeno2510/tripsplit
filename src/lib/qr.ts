import QRCode from 'qrcode';
import type { Expense, Member, Stop, Transfer, Trip } from '../types';
import { formatMoney, minorToInputString } from './math';
import { CATEGORY_MAP } from './constants';
import { isValidUpiId, sanitizeCsvCell, sanitizeSingleLine } from './sanitize';

/** Generates an offline scannable QR code PNG data URL (zero external API requests). */
export async function generateQrDataUrl(text: string, size = 240): Promise<string> {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 2,
    color: {
      dark: '#181715',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

/**
 * Constructs a standards-compliant `upi://pay` deep link for GPay, PhonePe, Paytm & BHIM.
 * Strips control characters, clamps positive integer paise, and validates VPA shape.
 */
export function buildUpiUri(params: {
  upiId: string;
  payeeName: string;
  amountCents: number;
  note: string;
}): string {
  const pa = sanitizeSingleLine(params.upiId, 320);
  if (pa && !isValidUpiId(pa)) {
    throw new Error('Invalid UPI ID format. Expected something like name@bank.');
  }
  const safeMinor = Math.max(0, Math.round(params.amountCents));
  const amount = (safeMinor / 100).toFixed(2);
  const query = new URLSearchParams({
    pa,
    pn: sanitizeSingleLine(params.payeeName, 80) || 'Payee',
    am: amount,
    cu: 'INR',
    tn: sanitizeSingleLine(params.note, 60) || 'TripSplit settlement',
  });
  return `upi://pay?${query.toString()}`;
}

/** Formats a shareable WhatsApp / plaintext settlement summary for the group. */
export function buildWhatsAppSummary(params: {
  trip: Trip;
  members: Member[];
  stops: Stop[];
  totalCents: number;
  transfers: Transfer[];
  shareUrl: string;
}): string {
  const memberMap = new Map(params.members.map((m) => [m.id, m]));
  const routeStr = [...params.stops]
    .sort((a, b) => a.pos - b.pos)
    .map((s) => s.name)
    .join(' → ');

  const lines: string[] = [
    `✈️ *${params.trip.name}* — TripSplit Settlement`,
    routeStr ? `🗺️ Route: ${routeStr}` : '',
    `💰 Total Trip Spend: *${formatMoney(params.totalCents, params.trip.currency)}*`,
    `👥 Members: ${params.members.length} | Status: ${params.trip.status === 'closed' ? 'Closed (Final)' : 'Live Preview'}`,
    '',
    '💸 *Minimized Settlement Plan:*',
  ].filter(Boolean);

  if (params.transfers.length === 0) {
    lines.push('🎉 All settled up! Zero pending payments.');
  } else {
    params.transfers.forEach((t, idx) => {
      const from = memberMap.get(t.fromId)?.name ?? 'Member';
      const to = memberMap.get(t.toId);
      const upiHint = to?.upi_id && params.trip.currency === 'INR' ? ` (UPI: ${to.upi_id})` : '';
      lines.push(
        `${idx + 1}. ${from} → *${to?.name ?? 'Member'}*: *${formatMoney(t.amountCents, params.trip.currency)}*${upiHint}`
      );
    });
  }

  lines.push('', `🔗 Live trip link: ${params.shareUrl}`);
  return lines.join('\n');
}

/** Builds RFC-4180 CSV content with OWASP CWE-1236 formula injection protection. */
export function buildExpensesCsv(
  trip: Trip,
  members: Member[],
  stops: Stop[],
  expenses: Expense[]
): string {
  const memberMap = new Map(members.map((m) => [m.id, m.name]));
  const stopMap = new Map(stops.map((s) => [s.id, s.name]));

  const headers = [
    'Date',
    'Title',
    'Category',
    'Stop',
    'Type',
    'Paid By',
    `Total (${trip.currency})`,
    'Split Mode',
    'Original Currency',
    'FX Rate',
    'Admin Override',
    'Notes',
    ...members.map((m) => `${m.name} Share (${trip.currency})`),
  ];

  const rows = expenses.map((e) => {
    const shareByMember = new Map(e.splits.map((s) => [s.member_id, s.share_cents]));
    return [
      e.spent_on,
      e.title,
      CATEGORY_MAP[e.category]?.label ?? e.category,
      e.stop_id ? stopMap.get(e.stop_id) ?? '' : '',
      e.is_fixed ? 'Fixed Upfront' : 'On-Trip',
      memberMap.get(e.payer_id) ?? '',
      minorToInputString(e.amount_cents, trip.currency),
      e.split_type,
      e.original_currency ?? trip.currency,
      e.fx_rate ?? 1,
      e.splits.some((s) => s.override) ? 'Yes' : 'No',
      e.notes ?? '',
      ...members.map((m) => minorToInputString(shareByMember.get(m.id) ?? 0, trip.currency)),
    ];
  });

  return [headers, ...rows].map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
}

export function exportExpensesToCsv(
  trip: Trip,
  members: Member[],
  stops: Stop[],
  expenses: Expense[]
): void {
  const csv = buildExpensesCsv(trip, members, stops, expenses);
  downloadBlob(csv, `${slugify(trip.name)}-expenses.csv`, 'text/csv;charset=utf-8;');
}

export function exportTripToJson(trip: Trip, payload: unknown): void {
  const json = JSON.stringify(payload, null, 2);
  downloadBlob(json, `${slugify(trip.name)}-backup.json`, 'application/json');
}

export function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'tripsplit'
  );
}

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
