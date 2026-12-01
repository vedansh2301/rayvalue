import { placeCountryBySegment } from './config.ts';
import { loadPlaceRegions, loadPublishedPlaces } from './repo.ts';
import { resourceModel } from './solar-resources.ts';

export async function loadResourceRegion(cc: string, slug: string) {
  const country = placeCountryBySegment(cc);
  if (!country) return { status: 'missing' } as const;
  const regions = await loadPlaceRegions(country.code);
  if (!regions.ok) return { status: 'unavailable' } as const;
  const region = regions.value.find((r) => r.slug === slug);
  if (!region) return { status: 'missing' } as const;
  const places = await loadPublishedPlaces({ country: country.code, regionCode: region.code });
  if (!places.ok) return { status: 'unavailable' } as const;
  const models = places.value.flatMap((p) => resourceModel(country, region, p) ?? []);
  return { status: 'ok', country, region, models } as const;
}
