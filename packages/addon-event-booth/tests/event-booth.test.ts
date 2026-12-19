import { describe, expect, test } from 'bun:test';

import {
  computeEventBoothCategoryAvailableIds,
  computeEventBoothCategoryIds,
  computeEventBoothCount,
  getBoothStatCount,
  planEventBoothSync,
  type BoothAvailability,
} from '../index';

// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth/models/event_event.py:27-89
// Odoo tests: test_event_internals.py:18-93 (test_event_configuration_booths_from_type)

const standardCategoryId = 1n;
const premiumCategoryId = 2n;

const typeBooths = [
  { name: 'Standard Booth', boothCategoryId: standardCategoryId },
  { name: 'Premium Booth', boothCategoryId: premiumCategoryId },
];

/** The booths left after Odoo's one2many commands: kept records plus creates. */
function applySyncPlan(
  existingBooths: readonly (BoothAvailability & { readonly boothCategoryId: bigint | null })[],
  plan: ReturnType<typeof planEventBoothSync>,
): (BoothAvailability & { readonly boothCategoryId: bigint | null })[] {
  const kept = existingBooths.filter((booth) => !plan.unlinkIds.includes(booth.id));
  const created = plan.createValues.map((values, index) => ({
    id: 100n + BigInt(index),
    isAvailable: true,
    boothCategoryId: values.boothCategoryId,
  }));
  return [...kept, ...created];
}

describe('_compute_event_booth_ids (event_event.py:27-54)', () => {
  test('an event without type and booths has nothing to synchronize', () => {
    // The `event_booth_ids = False` branch is the empty plan.
    expect(planEventBoothSync({ eventTypeId: null, existingBooths: [], typeBooths: [] })).toEqual({
      unlinkIds: [],
      createValues: [],
    });
  });

  test('a type without booths adds nothing and removes available booths', () => {
    const plan = planEventBoothSync({
      eventTypeId: 9n,
      existingBooths: [
        { id: 11n, isAvailable: true },
        { id: 12n, isAvailable: false },
      ],
      typeBooths: [],
    });
    expect(plan).toEqual({ unlinkIds: [11n], createValues: [] });
  });

  test('without a type only the available booths are removed', () => {
    const plan = planEventBoothSync({
      eventTypeId: null,
      existingBooths: [
        { id: 11n, isAvailable: true },
        { id: 12n, isAvailable: false },
      ],
      typeBooths: [],
    });
    expect(plan).toEqual({ unlinkIds: [11n], createValues: [] });
  });

  test('a type change keeps reserved booths, removes unused ones, adds type ones', () => {
    // test_event_internals.py:48-93: two custom booths, one sold, then the
    // event type is set to one with Standard and Premium template booths.
    const customBooths = [
      { id: 11n, isAvailable: true, boothCategoryId: standardCategoryId },
      { id: 12n, isAvailable: false, boothCategoryId: standardCategoryId },
    ];
    const plan = planEventBoothSync({ eventTypeId: 9n, existingBooths: customBooths, typeBooths });
    expect(plan).toEqual({
      unlinkIds: [11n],
      createValues: [
        { name: 'Standard Booth', boothCategoryId: standardCategoryId },
        { name: 'Premium Booth', boothCategoryId: premiumCategoryId },
      ],
    });

    const booths = applySyncPlan(customBooths, plan);
    expect(booths.map((booth) => booth.id)).toEqual([12n, 100n, 101n]);
    expect(computeEventBoothCount({ eventId: null, booths })).toEqual({ total: 3, available: 2 });
    expect(computeEventBoothCategoryIds(booths)).toEqual([standardCategoryId, premiumCategoryId]);
  });
});

describe('_compute_event_booth_count (event_event.py:69-79)', () => {
  test('a new event counts its booths in memory', () => {
    // test_event_internals.py:61-75: two booths, then one is sold.
    const booths = [{ isAvailable: true }, { isAvailable: true }];
    expect(computeEventBoothCount({ eventId: null, booths })).toEqual({ total: 2, available: 2 });
    expect(
      computeEventBoothCount({ eventId: null, booths: [booths[0], { isAvailable: false }] }),
    ).toEqual({ total: 2, available: 1 });
    expect(computeEventBoothCount({ eventId: null, booths: [] })).toEqual({
      total: 0,
      available: 0,
    });
  });

  test('_get_booth_stat_count aggregates the grouped rows by event', () => {
    // event_event.py:56-67: one read_group row per event and state.
    const statCounts = getBoothStatCount([
      { eventId: 1n, state: 'unavailable', count: 1 },
      { eventId: 1n, state: 'available', count: 2 },
      { eventId: 2n, state: 'available', count: 1 },
    ]);
    expect(statCounts.availableCountByEvent.get(1n)).toBe(2);
    expect(statCounts.totalCountByEvent.get(1n)).toBe(3);
    expect(statCounts.availableCountByEvent.get(2n)).toBe(1);
    expect(statCounts.totalCountByEvent.get(2n)).toBe(1);
    expect(statCounts.totalCountByEvent.has(3n)).toBe(false);
  });

  test('a stored event reads the grouped counts, missing events are zero', () => {
    const statCounts = getBoothStatCount([
      { eventId: 1n, state: 'available', count: 2 },
      { eventId: 1n, state: 'unavailable', count: 1 },
    ]);
    expect(computeEventBoothCount({ eventId: 1n, statCounts })).toEqual({
      total: 3,
      available: 2,
    });
    expect(computeEventBoothCount({ eventId: 3n, statCounts })).toEqual({
      total: 0,
      available: 0,
    });
  });
});

describe('event booth category computes (event_event.py:81-89)', () => {
  test('all distinct categories of the booths', () => {
    // test_event_internals.py:63: the two booths are in the standard category.
    expect(
      computeEventBoothCategoryIds([
        { boothCategoryId: standardCategoryId, isAvailable: true },
        { boothCategoryId: standardCategoryId, isAvailable: false },
        { boothCategoryId: premiumCategoryId, isAvailable: false },
        { boothCategoryId: null, isAvailable: true },
      ]),
    ).toEqual([standardCategoryId, premiumCategoryId]);
  });

  test('only the categories of available booths', () => {
    // test_event_internals.py:93: after the type change both categories are
    // present and both have an available booth.
    expect(
      computeEventBoothCategoryAvailableIds([
        { boothCategoryId: standardCategoryId, isAvailable: true },
        { boothCategoryId: premiumCategoryId, isAvailable: false },
      ]),
    ).toEqual([standardCategoryId]);
    expect(
      computeEventBoothCategoryAvailableIds([
        { boothCategoryId: standardCategoryId, isAvailable: true },
        { boothCategoryId: premiumCategoryId, isAvailable: true },
      ]),
    ).toEqual([standardCategoryId, premiumCategoryId]);
  });
});
