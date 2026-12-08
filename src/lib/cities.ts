import { TRAVEL_MODE_MAP } from './constants';
import type { TravelMode } from '../types';
import { CITY_DATABASE, type CityGuide } from '../data/cityCatalog';

export { CITY_DATABASE, type CityGuide };

export function findCityGuide(name: string): CityGuide | null {
  const q = name.trim().toLowerCase();
  if (!q) return null;
  const exact = CITY_DATABASE.find(
    (c) =>
      c.name.toLowerCase() === q ||
      c.aliases?.some((a) => a.toLowerCase() === q)
  );
  if (exact) return exact;
  return (
    CITY_DATABASE.find(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        q.includes(c.name.toLowerCase().split(' (')[0]) ||
        c.aliases?.some((a) => q.includes(a))
    ) ?? null
  );
}

export function getFallbackCityGuide(name: string): CityGuide {
  return {
    name,
    region: 'Custom Destination',
    lat: 0,
    lng: 0,
    tagline: `Explore ${name} at your group’s pace — log local discoveries in stop notes.`,
    mustVisit: [
      `Historic center & main square of ${name}`,
      'Sunrise or sunset viewpoint outside town',
      'Local craft bazaar or walking heritage street',
    ],
    localFood: [
      `Regional thali or signature local dish in ${name}`,
      'Busy morning breakfast stall recommended by locals',
      'Evening tea/coffee stop near the main promenade',
    ],
    dailyBudgetINR: '₹1,800 – ₹3,500 (est.)',
    bestTime: 'Oct – Mar',
    proTip: 'Ask your stay host for their top 2 walkable dinner spots and record shared group bookings as Fixed Costs.',
  };
}

export function searchCities(query: string, limit = 6): CityGuide[] {
  const q = query.trim().toLowerCase();
  if (!q) return CITY_DATABASE.slice(0, limit);
  return CITY_DATABASE.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.region.toLowerCase().includes(q) ||
      c.aliases?.some((a) => a.includes(q))
  ).slice(0, limit);
}

/**
 * Haversine great-circle distance in kilometers.
 */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateLegMetrics(
  from: { lat: number | null; lng: number | null },
  to: { lat: number | null; lng: number | null },
  mode: TravelMode
): { distanceKm: number; minutes: number } | null {
  if (
    from.lat == null ||
    from.lng == null ||
    to.lat == null ||
    to.lng == null ||
    (from.lat === 0 && from.lng === 0) ||
    (to.lat === 0 && to.lng === 0)
  ) {
    return null;
  }
  const meta = TRAVEL_MODE_MAP[mode] ?? TRAVEL_MODE_MAP.car;
  const raw = haversineKm(from.lat, from.lng, to.lat, to.lng);
  const dist = Math.max(1, Math.round(raw * meta.roadFactor));
  const boardingOverhead = mode === 'flight' ? 35 : mode === 'train' ? 10 : 0;
  const minutes = Math.max(5, Math.round((dist / meta.avgSpeedKmh) * 60 + boardingOverhead));
  return { distanceKm: dist, minutes };
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Optional free Nominatim geocoding for custom towns not in our built-in list.
 * Fails silently and gracefully so core app never breaks if offline or rate-limited.
 */
export async function geocodePlaceGraceful(
  name: string
): Promise<{ lat: number; lng: number } | null> {
  const local = findCityGuide(name);
  if (local) return { lat: local.lat, lng: local.lng };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(name)}`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!data?.[0]) return null;
    const lat = parseFloat(data[0].lat);
    const lng = parseFloat(data[0].lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { lat, lng };
    }
    return null;
  } catch {
    return null;
  }
}
