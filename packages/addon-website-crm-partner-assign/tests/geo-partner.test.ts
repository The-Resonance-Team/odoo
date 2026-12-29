// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
// search_geo_partner :146-217. Odoo case:
// addons/website_crm_partner_assign/tests/test_partner_assign.py
// test_partner_assign assigns the UK lead to the UK partner even though the
// Belgian partner is the only one with coordinates.
import { describe, expect, test } from 'bun:test';

import {
  filterGeoPartners,
  GEO_PARTNER_SEARCH_BOXES,
  searchGeoPartner,
  selectGeoPartners,
  weightedPartnerChoice,
  type GeoPartner,
} from '../index';

const UK = 235n;
const BE = 21n;

function partner(overrides: Partial<GeoPartner> & { id: bigint }): GeoPartner {
  return {
    weight: 10,
    latitude: null,
    longitude: null,
    countryId: UK,
    ...overrides,
  };
}

describe('GEO_PARTNER_SEARCH_BOXES', () => {
  test('the three boxes are 2/1.5, 4/3 and 8/8 in order', () => {
    expect(GEO_PARTNER_SEARCH_BOXES.map((box) => [box.latitudeDelta, box.longitudeDelta])).toEqual([
      [2, 1.5],
      [4, 3],
      [8, 8],
    ]);
  });
});

describe('filterGeoPartners (one bounding-box search :158-164)', () => {
  const query = { latitude: 52.45216, longitude: -1.898578, countryId: UK };

  test('a partner inside the box matches', () => {
    const inside = partner({ id: 1n, latitude: 52.45, longitude: -1.9 });
    expect(filterGeoPartners([inside], query).map((p) => p.id)).toEqual([1n]);
  });

  test('boundaries are strict and other countries, zero weights and inactive partners fail', () => {
    const partners = [
      partner({ id: 1n, latitude: 54.45216, longitude: -1.9 }),
      partner({ id: 2n, latitude: 52.45, longitude: -0.398578 }),
      partner({ id: 3n, latitude: 52.45, longitude: -1.9, countryId: BE }),
      partner({ id: 4n, latitude: 52.45, longitude: -1.9, weight: 0 }),
      partner({ id: 5n, latitude: 52.45, longitude: -1.9, active: false }),
      partner({ id: 6n, latitude: null, longitude: -1.9 }),
    ];
    expect(filterGeoPartners(partners, query)).toEqual([]);
  });

  test('declined partners are excluded', () => {
    const declined = partner({ id: 1n, latitude: 52.45, longitude: -1.9 });
    const kept = partner({ id: 2n, latitude: 52.45, longitude: -1.9 });
    expect(
      filterGeoPartners([declined, kept], { ...query, declinedPartnerIds: [1n] }).map((p) => p.id),
    ).toEqual([2n]);
  });

  test('a wider box matches what the small one misses', () => {
    const far = partner({ id: 1n, latitude: 55.5, longitude: -4.5 });
    expect(filterGeoPartners([far], query)).toEqual([]);
    expect(
      filterGeoPartners([far], { ...query, box: GEO_PARTNER_SEARCH_BOXES[2] }).map((p) => p.id),
    ).toEqual([1n]);
  });
});

describe('selectGeoPartners (:150-193)', () => {
  const lead = {
    countryId: UK,
    latitude: 52.45216,
    longitude: -1.898578,
    declinedPartnerIds: [],
  };

  test('the first non-empty box wins', () => {
    const small = partner({ id: 1n, latitude: 52.45, longitude: -1.9 });
    const large = partner({ id: 2n, latitude: 55.5, longitude: -4.5 });
    expect(selectGeoPartners([large, small], lead).map((p) => p.id)).toEqual([1n]);
  });

  test('the second box is used when the first is empty', () => {
    const medium = partner({ id: 2n, latitude: 55.5, longitude: -4.5 });
    expect(selectGeoPartners([medium], lead).map((p) => p.id)).toEqual([2n]);
  });

  test('the country-wide fallback needs no coordinates, as in test_partner_assign', () => {
    const belgian = partner({ id: 1n, countryId: BE, latitude: 50.7158956, longitude: 4.6128075 });
    const british = partner({ id: 2n, countryId: UK });
    expect(selectGeoPartners([belgian, british], lead).map((p) => p.id)).toEqual([2n]);
  });

  test('a lead without country or coordinates gets no candidates', () => {
    const british = partner({ id: 2n });
    expect(selectGeoPartners([british], { ...lead, countryId: null })).toEqual([]);
    expect(selectGeoPartners([british], { ...lead, latitude: 0 })).toEqual([]);
  });
});

describe('weightedPartnerChoice (random.choices :211-215)', () => {
  const population = [
    { id: 1n, weight: 1 },
    { id: 2n, weight: 3 },
  ];

  test('draws map onto the cumulative weights', () => {
    expect(weightedPartnerChoice(population, 0)?.id).toBe(1n);
    expect(weightedPartnerChoice(population, 0.24)?.id).toBe(1n);
    expect(weightedPartnerChoice(population, 0.25)?.id).toBe(2n);
    expect(weightedPartnerChoice(population, 0.999)?.id).toBe(2n);
  });

  test('a zero total weight returns null where Python raises', () => {
    expect(weightedPartnerChoice([{ weight: 0 }], 0.5)).toBeNull();
  });

  test('an out-of-range draw or a negative weight is rejected', () => {
    expect(() => weightedPartnerChoice(population, 1)).toThrow('draw must be in [0, 1)');
    expect(() => weightedPartnerChoice([{ weight: -1 }], 0.5)).toThrow(
      'weights must be non-negative',
    );
  });
});

describe('searchGeoPartner (:146-217)', () => {
  test('every lead with candidates gets a weighted partner, in lead order', () => {
    const result = searchGeoPartner({
      leads: [
        { id: 1n, countryId: UK, latitude: 52.45, longitude: -1.9 },
        { id: 2n, countryId: null, latitude: 52.45, longitude: -1.9 },
        { id: 3n, countryId: UK, latitude: 52.45, longitude: -1.9 },
      ],
      partners: [
        partner({ id: 10n, latitude: 52.4, longitude: -1.8, weight: 1 }),
        partner({ id: 11n, latitude: 52.4, longitude: -1.8, weight: 3 }),
      ],
      draws: [0.9, 0.1],
    });
    expect([...result]).toEqual([
      [1n, 11n],
      [3n, 10n],
    ]);
  });

  test('a missing draw is an error, not a silent zero', () => {
    expect(() =>
      searchGeoPartner({
        leads: [{ id: 1n, countryId: UK, latitude: 52.45, longitude: -1.9 }],
        partners: [partner({ id: 10n, latitude: 52.4, longitude: -1.8 })],
        draws: [],
      }),
    ).toThrow('a draw is required for every assigned lead');
  });
});
