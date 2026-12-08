import { describe, expect, it } from 'vitest';
import type { Expense, Member, Stop, Trip } from '../types';
import {
  buildExpensesCsv,
  buildUpiUri,
  buildWhatsAppSummary,
  generateQrDataUrl,
  slugify,
} from './qr';

const mockTrip: Trip = {
  id: 'trip-1',
  name: 'Rajasthan Heritage Circuit',
  origin: 'Delhi',
  destination: 'Udaipur',
  start_date: '2026-12-07',
  end_date: '2026-12-12',
  currency: 'INR',
  join_code: 'RAJ2026',
  status: 'active',
  description: null,
  budget_cents: 3400000,
  is_demo: true,
  demo_slug: 'rajasthan-demo',
  closed_at: null,
  admin_pin: null,
  version: 1,
  created_at: '2026-12-07T00:00:00Z',
  updated_at: '2026-12-07T00:00:00Z',
};

const mockMembers: Member[] = [
  {
    id: 'm1',
    trip_id: 'trip-1',
    name: 'Aman Sharma',
    role: 'admin',
    joined_at: '2026-12-07T00:00:00Z',
    left_at: null,
    avatar_color: '#C85A32',
    upi_id: 'aman.sharma@okaxis',
    email: null,
    note: null,
    updated_at: '2026-12-07T00:00:00Z',
  },
  {
    id: 'm2',
    trip_id: 'trip-1',
    name: 'Karan Mehta',
    role: 'member',
    joined_at: '2026-12-07T00:00:00Z',
    left_at: null,
    avatar_color: '#4338CA',
    upi_id: null,
    email: null,
    note: null,
    updated_at: '2026-12-07T00:00:00Z',
  },
];

const mockStops: Stop[] = [
  {
    id: 's1',
    trip_id: 'trip-1',
    name: 'Delhi',
    pos: 1000,
    mode_to_next: 'train',
    arrival: null,
    departure: null,
    duration_label: null,
    notes: null,
    lat: 28.6139,
    lng: 77.209,
    distance_to_next_km: 281,
    travel_minutes_to_next: 270,
    version: 1,
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
  },
  {
    id: 's2',
    trip_id: 'trip-1',
    name: 'Jaipur',
    pos: 2000,
    mode_to_next: 'car',
    arrival: null,
    departure: null,
    duration_label: '2 nights',
    notes: null,
    lat: 26.9124,
    lng: 75.7873,
    distance_to_next_km: null,
    travel_minutes_to_next: null,
    version: 1,
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
  },
];

describe('QR, UPI & Export Utilities', () => {
  it('builds a valid upi://pay URI with exact 2-decimal rupees and sanitized note', () => {
    const uri = buildUpiUri({
      upiId: 'aman.sharma@okaxis',
      payeeName: 'Aman\nSharma',
      amountCents: 495333,
      note: 'Rajasthan\tSettlement ' + 'x'.repeat(80),
    });
    expect(uri.startsWith('upi://pay?')).toBe(true);
    const params = new URLSearchParams(uri.split('?')[1]);
    expect(params.get('pa')).toBe('aman.sharma@okaxis');
    expect(params.get('pn')).toBe('Aman Sharma');
    expect(params.get('am')).toBe('4953.33');
    expect(params.get('cu')).toBe('INR');
    expect((params.get('tn') ?? '').length).toBeLessThanOrEqual(60);
  });

  it('rejects malformed UPI IDs and clamps negative amounts to 0.00', () => {
    expect(() =>
      buildUpiUri({
        upiId: 'invalid-upi',
        payeeName: 'Aman',
        amountCents: 10000,
        note: 'Test',
      })
    ).toThrow(/Invalid UPI ID/);

    const zeroUri = buildUpiUri({
      upiId: 'aman@okaxis',
      payeeName: 'Aman',
      amountCents: -500,
      note: '',
    });
    expect(new URLSearchParams(zeroUri.split('?')[1]).get('am')).toBe('0.00');
  });

  it('generates an offline PNG QR data URL without external network calls', async () => {
    const dataUrl = await generateQrDataUrl('https://tripsplit-chi-topaz.vercel.app/join/RAJ2026', 160);
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(dataUrl.length).toBeGreaterThan(200);
  });

  it('exports RFC-4180 CSV with formula-injection protection and exact member shares', () => {
    const expenses: Expense[] = [
      {
        id: 'e1',
        trip_id: 'trip-1',
        title: '=HYPERLINK("https://evil.example","Free Lunch")',
        amount_cents: 100001,
        category: 'food',
        spent_on: '2026-12-08',
        spent_at: null,
        has_explicit_time: false,
        payer_id: 'm1',
        split_type: 'equal',
        is_fixed: false,
        stop_id: 's2',
        notes: 'Spicy, tasty "thali"',
        original_currency: 'INR',
        original_amount_cents: 100001,
        fx_rate: 1,
        created_by_member_id: 'm1',
        version: 1,
        created_at: '2026-12-08T00:00:00Z',
        updated_at: '2026-12-08T00:00:00Z',
        splits: [
          { id: 'sp1', expense_id: 'e1', member_id: 'm1', share_cents: 50001, override: false, weight: null },
          { id: 'sp2', expense_id: 'e1', member_id: 'm2', share_cents: 50000, override: true, weight: null },
        ],
      },
    ];

    const csv = buildExpensesCsv(mockTrip, mockMembers, mockStops, expenses);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('Aman Sharma Share (INR)');
    expect(lines[1]).toContain('"\'=HYPERLINK(');
    expect(lines[1]).toContain('500.01,500');
    expect(lines[1]).toContain(',Yes,');
    expect(lines[1]).toContain('"Spicy, tasty ""thali"""');
  });

  it('formats WhatsApp summary for settled and unsettled trips', () => {
    const settled = buildWhatsAppSummary({
      trip: { ...mockTrip, status: 'closed' },
      members: mockMembers,
      stops: mockStops,
      totalCents: 100000,
      transfers: [],
      shareUrl: 'https://tripsplit-chi-topaz.vercel.app',
    });
    expect(settled).toContain('Closed (Final)');
    expect(settled).toContain('Delhi → Jaipur');
    expect(settled).toContain('All settled up');

    const active = buildWhatsAppSummary({
      trip: mockTrip,
      members: mockMembers,
      stops: mockStops,
      totalCents: 100000,
      transfers: [{ fromId: 'm2', toId: 'm1', amountCents: 50000 }],
      shareUrl: 'https://tripsplit-chi-topaz.vercel.app',
    });
    expect(active).toContain('Karan Mehta → *Aman Sharma*');
    expect(active).toContain('UPI: aman.sharma@okaxis');
  });

  it('slugifies filenames cleanly with safe fallback', () => {
    expect(slugify('Rajasthan Trip 2026!!')).toBe('rajasthan-trip-2026');
    expect(slugify('   ')).toBe('tripsplit');
  });
});
