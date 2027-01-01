import { describe, expect, it } from 'vitest';
import { calculateInteractiveDcf, calculatePositionSize } from './format';

describe('Interactive FCFF DCF matches Rust deterministic fixtures', () => {
  const base = {
    initialFcff: 5,
    forecastYears: 5,
    excessCash: 0,
    totalDebt: 0,
    dilutedShares: 1,
    currentPrice: 75,
  };

  it('computes Bear case $59.07', () => {
    const res = calculateInteractiveDcf({ ...base, growthRatePct: 3, waccPct: 11, terminalGrowthPct: 2 });
    expect(res.valid).toBe(true);
    expect(res.fairValuePerShare).toBeCloseTo(59.07, 1);
  });

  it('computes Base case $86.01', () => {
    const res = calculateInteractiveDcf({ ...base, growthRatePct: 8, waccPct: 10, terminalGrowthPct: 2.5 });
    expect(res.valid).toBe(true);
    expect(res.fairValuePerShare).toBeCloseTo(86.01, 1);
  });

  it('computes Bull case $120.41', () => {
    const res = calculateInteractiveDcf({ ...base, growthRatePct: 11, waccPct: 9, terminalGrowthPct: 3 });
    expect(res.valid).toBe(true);
    expect(res.fairValuePerShare).toBeCloseTo(120.41, 1);
  });

  it('rejects WACC <= terminal growth', () => {
    const res = calculateInteractiveDcf({ ...base, growthRatePct: 8, waccPct: 3, terminalGrowthPct: 3 });
    expect(res.valid).toBe(false);
  });
});

describe('Malaysian MYR Risk & Position Size Calculator', () => {
  it('sizes long-only positions respecting MYR risk budget and FX spread', () => {
    const res = calculatePositionSize({
      capitalMyr: 50000,
      usdMyrRate: 4.42,
      riskPct: 1.0,
      entryPriceUsd: 100,
      invalidationPriceUsd: 90,
      targetPriceUsd: 130,
      brokerFeeUsd: 2.5,
      fxSpreadPct: 0.35,
      allowFractional: false,
    });
    expect(res.valid).toBe(true);
    expect(res.shares).toBeGreaterThan(0);
    expect(res.rewardToRisk).toBeGreaterThan(2.0);
  });

  it('rejects invalidation >= entry price', () => {
    const res = calculatePositionSize({
      capitalMyr: 50000,
      usdMyrRate: 4.42,
      riskPct: 1.0,
      entryPriceUsd: 100,
      invalidationPriceUsd: 105,
      targetPriceUsd: 130,
      brokerFeeUsd: 2.5,
      fxSpreadPct: 0.35,
      allowFractional: false,
    });
    expect(res.valid).toBe(false);
  });
});
