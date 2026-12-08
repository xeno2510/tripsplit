import { describe, expect, it } from 'vitest';
import { computeDraftSplitShares, convertAmountToBaseMinor } from './expenseSplitLogic';

describe('convertAmountToBaseMinor', () => {
  it('returns identity conversion when original and base currencies match', () => {
    expect(convertAmountToBaseMinor('1250.50', 'INR', 'INR', '1')).toEqual({
      origCents: 125050,
      baseCents: 125050,
      rate: 1,
    });
  });

  it('converts USD to INR integer paise with exact rounding', () => {
    const res = convertAmountToBaseMinor('25.00', 'USD', 'INR', '84.20');
    expect(res.origCents).toBe(2500);
    expect(res.baseCents).toBe(210500);
    expect(res.rate).toBe(84.2);
  });

  it('handles zero-decimal JPY conversion cleanly', () => {
    const res = convertAmountToBaseMinor('1000', 'JPY', 'INR', '0.56');
    expect(res.origCents).toBe(1000);
    expect(res.baseCents).toBe(56000);
  });

  it('returns 0 baseCents when exchange rate is invalid, zero, or negative', () => {
    expect(convertAmountToBaseMinor('100', 'USD', 'INR', '0').baseCents).toBe(0);
    expect(convertAmountToBaseMinor('100', 'USD', 'INR', '-5').baseCents).toBe(0);
    expect(convertAmountToBaseMinor('100', 'USD', 'INR', 'abc').baseCents).toBe(0);
  });
});

describe('computeDraftSplitShares', () => {
  const base = {
    baseCurrency: 'INR',
    exactInputs: {},
    pctInputs: {},
    shareInputs: {},
  };

  it('returns empty shares when amount is zero or no participants selected', () => {
    expect(
      computeDraftSplitShares({ ...base, splitType: 'equal', totalCents: 0, selectedIds: ['a'] })
        .shares
    ).toEqual({});
    expect(
      computeDraftSplitShares({ ...base, splitType: 'equal', totalCents: 1000, selectedIds: [] })
        .shares
    ).toEqual({});
  });

  it('splits ₹100.00 (10000 paise) equally among 3 members with remainder count = 1', () => {
    const res = computeDraftSplitShares({
      ...base,
      splitType: 'equal',
      totalCents: 10000,
      selectedIds: ['m3', 'm1', 'm2'],
    });
    expect(res.remainderCount).toBe(1);
    expect(res.shares.m1 + res.shares.m2 + res.shares.m3).toBe(10000);
    expect(Object.values(res.shares).sort((a, b) => a - b)).toEqual([3333, 3333, 3334]);
  });

  it('parses exact user inputs into base minor units', () => {
    const res = computeDraftSplitShares({
      ...base,
      splitType: 'exact',
      totalCents: 50000,
      selectedIds: ['a', 'b'],
      exactInputs: { a: '320.25', b: '179.75' },
    });
    expect(res.shares).toEqual({ a: 32025, b: 17975 });
  });

  it('computes percentage splits summing cleanly to totalCents', () => {
    const res = computeDraftSplitShares({
      ...base,
      splitType: 'percentage',
      totalCents: 100000,
      selectedIds: ['a', 'b', 'c'],
      pctInputs: { a: '50', b: '30', c: '20' },
    });
    expect(res.pctSum).toBe(100);
    expect(res.shares).toEqual({ a: 50000, b: 30000, c: 20000 });
  });

  it('guards against zero/negative percentage inputs without NaN', () => {
    const res = computeDraftSplitShares({
      ...base,
      splitType: 'percentage',
      totalCents: 10000,
      selectedIds: ['a', 'b'],
      pctInputs: { a: '-10', b: '0' },
    });
    expect(res.pctSum).toBe(0);
    expect(res.shares).toEqual({ a: 0, b: 0 });
  });

  it('computes weighted share splits using Hamilton largest-remainder method', () => {
    const res = computeDraftSplitShares({
      ...base,
      splitType: 'shares',
      totalCents: 10000,
      selectedIds: ['a', 'b'],
      shareInputs: { a: '2', b: '1' },
    });
    expect(res.weightSum).toBe(3);
    expect(res.shares.a + res.shares.b).toBe(10000);
    expect(res.shares).toEqual({ a: 6667, b: 3333 });
  });
});
