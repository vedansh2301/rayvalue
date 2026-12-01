import { seasonalOutput } from '../calc/local-production.ts';
import { maxDate, toDate } from '../seo/lastmod.ts';
import { placePath, type PlaceCountry } from './config.ts';
import { evaluatePlace, isSourcedFact } from './gate.ts';
import type { PlaceRegion, PlaceWithFacts } from './schema.ts';
import { parseYieldNote } from './yield-rows.ts';

const RESOURCE_COPY_REVISED_ON = '2026-12-01';

export const resourceRegionPath = (country: PlaceCountry, region: string) => `/solar-tools/${country.segment}/${region}`;
export type LocalResource = 'production-calculator' | 'solar-quote-guide';
export const resourcePath = (country: PlaceCountry, region: string, city: string, page: LocalResource) =>
  `${resourceRegionPath(country, region)}/${city}/${page}`;

export function resourceModel(country: PlaceCountry, region: PlaceRegion, place: PlaceWithFacts) {
  if (!evaluatePlace(country.code, place).renders) return null;
  const rows = place.place_facts;
  const annual = rows.find((f) => f.key === 'solar_yield_kwh_per_kwp' && f.scope === 'place' && isSourcedFact(f));
  const model = parseYieldNote(annual?.note ?? '');
  if (!annual?.source_url || !annual.publisher || !annual.verified_on || !model || annual.value_num === null) return null;
  const source = annual.source_url;
  const monthly = Array.from({ length: 12 }, (_, i) => rows.find((f) =>
    f.key === 'solar_yield_monthly_kwh_per_kwp' && f.period === `m${String(i + 1).padStart(2, '0')}` &&
    f.scope === 'place' && f.source_url === source && f.note?.replace(/^month=\d+;\s*/, '') === annual.note && isSourcedFact(f))?.value_num ?? NaN);
  const season = seasonalOutput(monthly);
  // Annual and monthly rows are rounded separately on import. A materially different total indicates mixed inputs.
  if (!season || Math.abs(season.annual - annual.value_num) > 1) return null;
  return {
    place, model, monthly, season, source, publisher: annual.publisher, checked: annual.verified_on,
    lastmod: maxDate(RESOURCE_COPY_REVISED_ON, toDate(place.updated_at), ...rows.filter(isSourcedFact).map((f) => f.verified_on)),
    placeHref: placePath(country, region.slug, place.slug),
    calcHref: resourcePath(country, region.slug, place.slug, 'production-calculator'),
    guideHref: resourcePath(country, region.slug, place.slug, 'solar-quote-guide'),
  };
}

export type ResourceModel = NonNullable<ReturnType<typeof resourceModel>>;

export function comparableModels(models: readonly ResourceModel[]) {
  // Each location uses its modelled tilt. Split comparisons if the weather dataset or loss assumptions differ.
  const groups = new Map<string, ResourceModel[]>();
  for (const row of models) {
    const key = JSON.stringify([row.publisher, row.model.db, row.model.loss]);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].filter((group) => group.length >= 3).map((group) =>
    group.sort((a, b) => b.season.annual - a.season.annual || a.place.slug.localeCompare(b.place.slug)));
}
