import { describe, expect, it } from 'vitest';
import { llmsPageUrls, renderCountryLlms } from '../seo/llms';
import { renderSitemaps } from '../seo/sitemaps';
import { placeCountryByCode } from './config';
import { placeIndexEntries } from './index-entries';
import { fact, place, regions } from './test-fixtures';
import { resourceModel } from './solar-resources';

const country = placeCountryByCode('GB')!;
const region = regions[0]!;
function testPlace(slug: string, monthlyOutput = 100) {
  const note = 'db=PVGIS-SARAH3;tilt=43;azimuth=180;loss=14';
  return place({
    name: slug, slug, id: slug,
    place_facts: [
      fact('solar_yield_kwh_per_kwp', { note, value_num: 12 * monthlyOutput }),
      ...Array.from({ length: 12 }, (_, i) =>
        fact('solar_yield_monthly_kwh_per_kwp', { note: `month=${i + 1}; ${note}`, period: `m${String(i + 1).padStart(2, '0')}`, value_num: monthlyOutput })),
      fact('homeownership_pct'),
      fact('pv_installations_cumulative'),
    ],
  });
}

describe('local resource eligibility', () => {
  it('requires a published place and a complete, consistent primary production model', () => {
    const p = testPlace('a');
    expect(resourceModel(country, region, p)?.season.annual).toBe(1200);
    expect(resourceModel(country, region, { ...p, published: false })).toBeNull();
    const wrongSource = p.place_facts.map((f) => f.period === 'm03' ? { ...f, source_url: 'https://example.net' } : f);
    expect(resourceModel(country, region, { ...p, place_facts: wrongSource })).toBeNull();
    const wrongValue = p.place_facts.map((f) => f.period === 'm03' ? { ...f, value_num: 200 } : f);
    expect(resourceModel(country, region, { ...p, place_facts: wrongValue })).toBeNull();
  });

  it('shares the same eligible URLs across XML and the country llms guide', () => {
    const entries = placeIndexEntries(regions, [testPlace('a'), testPlace('b', 110), testPlace('c', 120), place({ slug: 'missing-data' })]);
    const { files } = renderSitemaps(entries);
    const tools = files.get('sitemap-uk-local-tools.xml') ?? '';
    const guides = files.get('sitemap-uk-local-guides.xml') ?? '';
    expect(tools.match(/<loc>/g)).toHaveLength(3);
    expect(guides.match(/<loc>/g)).toHaveLength(4);
    const txt = llmsPageUrls(renderCountryLlms(entries, 'uk'));
    for (const { path } of entries.filter((e) => e.type === 'local-tools' || e.type === 'local-guides')) {
      expect(txt).toContain(`https://rayvalue.com${path}`);
    }
    expect(tools).not.toContain('missing-data');
  });
});
