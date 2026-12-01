/** PVGIS climatological monthly estimates scaled to a user-selected nameplate capacity. */
export function productionAtSize(monthly: readonly number[], capacity: number) {
  if (monthly.length !== 12 || monthly.some((v) => !Number.isFinite(v) || v < 0) ||
      !Number.isFinite(capacity) || capacity <= 0) return null;
  const output = monthly.map((value) => value * capacity);
  const annual = output.reduce((total, value) => total + value, 0);
  if (!Number.isFinite(annual) || annual <= 0) return null;
  return { monthly: output, annual };
}

/** Lowest-output consecutive three months, including a window crossing December. */
export function seasonalOutput(monthly: readonly number[]) {
  const baseline = productionAtSize(monthly, 1);
  if (!baseline) return null;
  const windows = monthly.map((value, i) => value + monthly[(i + 1) % 12]! + monthly[(i + 2) % 12]!);
  const low = Math.min(...windows);
  const start = windows.indexOf(low);
  return {
    annual: baseline.annual,
    low,
    lowShare: low / baseline.annual,
    lowMonths: [start, (start + 1) % 12, (start + 2) % 12],
    peakMonth: monthly.indexOf(Math.max(...monthly)),
  };
}

/** Numeric span between two named scenarios, with no implied probability bounds. */
export function annualScenarioSpan(a: number, b: number): readonly [number, number] {
  return [Math.min(a, b), Math.max(a, b)];
}
