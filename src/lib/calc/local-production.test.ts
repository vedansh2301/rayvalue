import { describe, expect, it } from 'vitest';
import { annualScenarioSpan, productionAtSize, seasonalOutput } from './local-production';

describe('local PVGIS production', () => {
  it('scales all months for a decimal nameplate capacity', () => {
    expect(productionAtSize(Array(12).fill(100), 4.5)).toEqual({ annual: 5400, monthly: Array(12).fill(450) });
  });

  it('finds a low-output window spanning the year boundary', () => {
    const months = [10, 20, 40, 50, 60, 70, 80, 90, 60, 50, 30, 15];
    const result = seasonalOutput(months);
    expect(result).toMatchObject({ annual: 575, low: 45, lowMonths: [11, 0, 1], peakMonth: 7 });
    expect(result?.lowShare).toBeCloseTo(45 / 575);
  });

  it('orders the scenario endpoints regardless of input order', () => {
    expect(annualScenarioSpan(8000, 4000)).toEqual([4000, 8000]);
  });

  it('rejects invalid inputs and a data series with no production', () => {
    expect(productionAtSize(Array(12).fill(10), Infinity)).toBeNull();
    expect(productionAtSize(Array(12).fill(10), 0)).toBeNull();
    expect(seasonalOutput(Array(11).fill(100))).toBeNull();
    expect(seasonalOutput(Array(12).fill(0))).toBeNull();
    expect(seasonalOutput([-1, ...Array(11).fill(100)])).toBeNull();
  });
});
