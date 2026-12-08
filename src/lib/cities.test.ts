import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  estimateLegMetrics,
  findCityGuide,
  formatDurationMinutes,
  geocodePlaceGraceful,
  getFallbackCityGuide,
  haversineKm,
  searchCities,
} from './cities';
import type { TravelMode } from '../types';

describe('Cities, Distance & Graceful Geocoding', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('finds curated Indian & global cities case-insensitively and returns null for unknown places', () => {
    const jaipur = findCityGuide('jaipur');
    expect(jaipur).not.toBeNull();
    expect(jaipur?.mustVisit.length).toBeGreaterThan(0);
    expect(jaipur?.localFood.length).toBeGreaterThan(0);
    expect(findCityGuide('NonExistentVillageXYZ')).toBeNull();
  });

  it('searches cities by prefix/substring with bounded results', () => {
    const results = searchCities('goa', 5);
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(5);
    expect(searchCities('', 4).length).toBe(4);
  });

  it('computes accurate Haversine distances', () => {
    expect(haversineKm(28.6139, 77.209, 28.6139, 77.209)).toBe(0);
    // Delhi -> Jaipur straight-line is ~238–242 km
    const delJai = haversineKm(28.6139, 77.209, 26.9124, 75.7873);
    expect(delJai).toBeGreaterThan(225);
    expect(delJai).toBeLessThan(260);
  });

  it('estimates realistic distance & travel duration across all 7 travel modes', () => {
    const from = { lat: 28.6139, lng: 77.209 };
    const to = { lat: 26.9124, lng: 75.7873 };
    const modes: TravelMode[] = ['car', 'bus', 'train', 'flight', 'bike', 'walk', 'ferry'];

    const results = Object.fromEntries(
      modes.map((m) => [m, estimateLegMetrics(from, to, m)])
    ) as Record<TravelMode, { distanceKm: number; minutes: number } | null>;

    for (const m of modes) {
      expect(results[m]).not.toBeNull();
      expect(results[m]!.distanceKm).toBeGreaterThan(0);
      expect(results[m]!.minutes).toBeGreaterThan(0);
    }
    // Flight must be faster than walking over 240 km!
    expect(results.flight!.minutes).toBeLessThan(results.walk!.minutes);
    // Missing coordinates degrade gracefully to null
    expect(estimateLegMetrics({ lat: null, lng: null }, to, 'car')).toBeNull();
  });

  it('formats durations cleanly across minutes, hours, and zero', () => {
    expect(formatDurationMinutes(45)).toBe('45m');
    expect(formatDurationMinutes(120)).toBe('2h');
    expect(formatDurationMinutes(145)).toBe('2h 25m');
    expect(formatDurationMinutes(0)).toBe('');
    expect(formatDurationMinutes(null)).toBe('');
  });

  it('provides a helpful fallback city guide for unlisted towns', () => {
    const guide = getFallbackCityGuide('Bundi');
    expect(guide.name).toBe('Bundi');
    expect(guide.mustVisit.length).toBeGreaterThan(0);
    expect(guide.localFood.length).toBeGreaterThan(0);
  });

  it('returns curated coords without network and degrades gracefully when Nominatim fails', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    const cached = await geocodePlaceGraceful('Jaipur');
    expect(cached).not.toBeNull();
    expect(spy).not.toHaveBeenCalled();

    spy.mockRejectedValueOnce(new Error('Network offline'));
    const offline = await geocodePlaceGraceful('RemoteTownNeverInCatalog123');
    expect(offline).toBeNull();

    spy.mockResolvedValueOnce(new Response('Server Error', { status: 500 }));
    const httpErr = await geocodePlaceGraceful('AnotherRemoteTown456');
    expect(httpErr).toBeNull();

    spy.mockResolvedValueOnce(
      new Response(JSON.stringify([{ lat: '25.4305', lon: '75.6499' }]), { status: 200 })
    );
    const live = await geocodePlaceGraceful('Bundi, Rajasthan');
    expect(live).toEqual({ lat: 25.4305, lng: 75.6499 });
  });
});
