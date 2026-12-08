import type { ExpenseCategory, TravelMode, ChecklistCategory, PaymentMethod } from '../types';

export interface CurrencyMeta {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  locale: string;
  approxToINR: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2, locale: 'en-IN', approxToINR: 1 },
  { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, locale: 'en-US', approxToINR: 84.5 },
  { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, locale: 'en-IE', approxToINR: 91.2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, locale: 'en-GB', approxToINR: 107.4 },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', decimals: 2, locale: 'en-US', approxToINR: 23.0 },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', decimals: 2, locale: 'en-US', approxToINR: 2.48 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2, locale: 'en-SG', approxToINR: 63.1 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0, locale: 'en-US', approxToINR: 0.56 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2, locale: 'en-AU', approxToINR: 55.2 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', decimals: 2, locale: 'en-CA', approxToINR: 60.4 },
];

export const CURRENCY_MAP: Record<string, CurrencyMeta> = Object.fromEntries(
  CURRENCIES.map((c) => [c.code, c])
);

export function getSuggestedFxRate(fromCode: string, toCode: string): number {
  if (fromCode === toCode) return 1;
  const from = CURRENCY_MAP[fromCode]?.approxToINR ?? 1;
  const to = CURRENCY_MAP[toCode]?.approxToINR ?? 1;
  return Number((from / to).toFixed(4));
}

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  color: string;
  bg: string;
  text: string;
  border: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'stay', label: 'Stay', color: '#C85A32', bg: '#FDF3EE', text: '#A84623', border: '#F4C3AB' },
  { id: 'food', label: 'Food & Drinks', color: '#0F766E', bg: '#ECFDF9', text: '#115E59', border: '#A7F3D0' },
  { id: 'transport', label: 'Transport', color: '#4338CA', bg: '#EEF2FF', text: '#3730A3', border: '#C7D2FE' },
  { id: 'activities', label: 'Activities', color: '#B45309', bg: '#FFFBEB', text: '#92400E', border: '#FDE68A' },
  { id: 'shopping', label: 'Shopping', color: '#BE123C', bg: '#FFF1F2', text: '#9F1239', border: '#FECDD3' },
  { id: 'other', label: 'Other', color: '#57534E', bg: '#F5F5F4', text: '#44403C', border: '#D6D3D1' },
];

export const CATEGORY_MAP: Record<ExpenseCategory, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<ExpenseCategory, CategoryMeta>;

export interface TravelModeMeta {
  id: TravelMode;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  dashArray?: string;
  avgSpeedKmh: number;
  roadFactor: number;
}

export const TRAVEL_MODES: TravelModeMeta[] = [
  { id: 'car', label: 'Car / Cab', shortLabel: 'Cab', color: '#C85A32', bg: '#FDF3EE', avgSpeedKmh: 58, roadFactor: 1.24 },
  { id: 'train', label: 'Train', shortLabel: 'Train', color: '#4338CA', bg: '#EEF2FF', dashArray: '8 6', avgSpeedKmh: 66, roadFactor: 1.18 },
  { id: 'bus', label: 'Bus / Coach', shortLabel: 'Bus', color: '#0F766E', bg: '#ECFDF9', dashArray: '4 4', avgSpeedKmh: 48, roadFactor: 1.26 },
  { id: 'flight', label: 'Flight', shortLabel: 'Flight', color: '#0369A1', bg: '#F0F9FF', dashArray: '12 8', avgSpeedKmh: 620, roadFactor: 1.0 },
  { id: 'bike', label: 'Bike / Scooter', shortLabel: 'Bike', color: '#B45309', bg: '#FFFBEB', dashArray: '6 4', avgSpeedKmh: 38, roadFactor: 1.24 },
  { id: 'walk', label: 'Walking', shortLabel: 'Walk', color: '#15803D', bg: '#F0FDF4', dashArray: '2 5', avgSpeedKmh: 4.8, roadFactor: 1.15 },
  { id: 'ferry', label: 'Ferry / Boat', shortLabel: 'Ferry', color: '#0E7490', bg: '#ECFEFF', dashArray: '3 6', avgSpeedKmh: 28, roadFactor: 1.12 },
];

export const TRAVEL_MODE_MAP: Record<TravelMode, TravelModeMeta> = Object.fromEntries(
  TRAVEL_MODES.map((m) => [m.id, m])
) as Record<TravelMode, TravelModeMeta>;

export const CHECKLIST_CATEGORIES: { id: ChecklistCategory; label: string }[] = [
  { id: 'booking', label: 'Bookings' },
  { id: 'docs', label: 'IDs & Tickets' },
  { id: 'packing', label: 'Packing' },
  { id: 'gear', label: 'Tech & Gear' },
  { id: 'general', label: 'General' },
];

export const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'upi', label: 'UPI (GPay / PhonePe)' },
  { id: 'cash', label: 'Cash' },
  { id: 'bank', label: 'Bank Transfer / IMPS' },
  { id: 'card', label: 'Card' },
  { id: 'other', label: 'Other' },
];

export const AVATAR_COLORS = [
  '#C85A32',
  '#0F766E',
  '#4338CA',
  '#B45309',
  '#BE123C',
  '#0369A1',
  '#15803D',
  '#7C2D12',
  '#6D28D9',
  '#0E7490',
];

export function pickAvatarColor(index: number): string {
  return AVATAR_COLORS[Math.abs(index) % AVATAR_COLORS.length];
}

export function generateJoinCode(seedName?: string): string {
  const prefix = (seedName || 'TRP')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3)
    .padEnd(3, 'X');
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}${suffix}`;
}
