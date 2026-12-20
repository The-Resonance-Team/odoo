import { describe, expect, test } from 'bun:test';

import {
  availableBoothsDomain,
  boothChoiceValues,
  buildBoothRegisterFormUrl,
  computeBoothMainValues,
  computeUnavailableBooths,
  planRequestedBooths,
  requestedBoothsDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth/controllers/event_booth.py
// (pinned 67611077d3ee).

describe('_prepare_booth_main_values (event_booth.py:120-133)', () => {
  test('the requested available category is selected and keeps the booth ids', () => {
    expect(
      computeBoothMainValues({
        availableBoothCategoryIds: [5n, 7n],
        boothCategoryId: 7n,
        boothIds: '1,2',
      }),
    ).toEqual({
      availableBoothCategoryIds: [5n, 7n],
      selectedBoothCategoryId: 7n,
      selectedBoothIds: '1,2',
    });
  });

  test('an unavailable requested category falls back to the first and drops the ids', () => {
    expect(
      computeBoothMainValues({
        availableBoothCategoryIds: [5n, 7n],
        boothCategoryId: 9n,
        boothIds: '1,2',
      }),
    ).toEqual({
      availableBoothCategoryIds: [5n, 7n],
      selectedBoothCategoryId: 5n,
      selectedBoothIds: null,
    });
  });

  test('no requested category keeps the ids, like False == False', () => {
    // chosen is the empty recordset whose id is False, and the query value is
    // False too, so the comparison holds even though a default is displayed.
    expect(
      computeBoothMainValues({
        availableBoothCategoryIds: [5n, 7n],
        boothCategoryId: null,
        boothIds: '1,2',
      }),
    ).toEqual({
      availableBoothCategoryIds: [5n, 7n],
      selectedBoothCategoryId: 5n,
      selectedBoothIds: '1,2',
    });
  });

  test('no available category selects none and still keeps the ids when none is requested', () => {
    expect(
      computeBoothMainValues({
        availableBoothCategoryIds: [],
        boothCategoryId: null,
        boothIds: '1,2',
      }),
    ).toEqual({
      availableBoothCategoryIds: [],
      selectedBoothCategoryId: null,
      selectedBoothIds: '1,2',
    });
  });

  test('an empty booth id string is dropped', () => {
    expect(
      computeBoothMainValues({
        availableBoothCategoryIds: [],
        boothCategoryId: null,
        boothIds: '',
      }).selectedBoothIds,
    ).toBeNull();
  });
});

describe('_get_requested_booths (event_booth.py:92-101)', () => {
  test('the search domain is event, available state, requested ids', () => {
    expect(requestedBoothsDomain(4n, [2n, 1n])).toEqual([
      ['event_id', '=', 4n],
      ['state', '=', 'available'],
      ['id', 'in', [2n, 1n]],
    ]);
  });

  test('matching ids in one category are valid', () => {
    expect(
      planRequestedBooths({
        requestedIds: [2n, 1n],
        foundBooths: [
          { id: 2n, boothCategoryId: 8n },
          { id: 1n, boothCategoryId: 8n },
        ],
      }),
    ).toEqual({
      valid: true,
      booths: [
        { id: 2n, boothCategoryId: 8n },
        { id: 1n, boothCategoryId: 8n },
      ],
    });
  });

  test('a different id order or a missing booth is invalid', () => {
    // Odoo compares the requested list with booths.ids, which is in id order.
    expect(
      planRequestedBooths({
        requestedIds: [1n, 2n],
        foundBooths: [
          { id: 2n, boothCategoryId: 8n },
          { id: 1n, boothCategoryId: 8n },
        ],
      }),
    ).toEqual({ valid: false, booths: [] });
    expect(
      planRequestedBooths({
        requestedIds: [1n, 2n],
        foundBooths: [{ id: 1n, boothCategoryId: 8n }],
      }),
    ).toEqual({ valid: false, booths: [] });
  });

  test('several booth categories are invalid', () => {
    expect(
      planRequestedBooths({
        requestedIds: [1n, 2n],
        foundBooths: [
          { id: 1n, boothCategoryId: 8n },
          { id: 2n, boothCategoryId: 9n },
        ],
      }),
    ).toEqual({ valid: false, booths: [] });
  });

  test('an empty category does not count in the category union', () => {
    // booths.booth_category_id drops empty values, so one real category is
    // enough even with an uncategorized booth.
    expect(
      planRequestedBooths({
        requestedIds: [1n, 2n],
        foundBooths: [
          { id: 1n, boothCategoryId: 8n },
          { id: 2n, boothCategoryId: null },
        ],
      }).valid,
    ).toBe(true);
    expect(
      planRequestedBooths({
        requestedIds: [1n],
        foundBooths: [{ id: 1n, boothCategoryId: null }],
      }),
    ).toEqual({ valid: false, booths: [] });
  });
});

describe('check_booths_availability (event_booth.py:172-179)', () => {
  test('no requested id answers the empty dict', () => {
    expect(computeUnavailableBooths([], [])).toEqual({});
  });

  test('the unavailable booths are listed in browse order', () => {
    expect(
      computeUnavailableBooths(
        [3n, 1n, 2n],
        [
          { id: 3n, isAvailable: false },
          { id: 1n, isAvailable: true },
          { id: 2n, isAvailable: false },
        ],
      ),
    ).toEqual({ unavailable_booths: [3n, 2n] });
  });

  test('all available still answers the key with an empty list', () => {
    // The JS reads data.unavailable_booths.length, which is 0 but defined.
    expect(computeUnavailableBooths([1n], [{ id: 1n, isAvailable: true }])).toEqual({
      unavailable_booths: [],
    });
  });
});

describe('get_booth_category_available_booths (event_booth.py:181-192)', () => {
  test('the search domain is event, category, available state', () => {
    expect(availableBoothsDomain(4n, 8n)).toEqual([
      ['event_id', '=', 4n],
      ['booth_category_id', '=', 8n],
      ['state', '=', 'available'],
    ]);
  });

  test('each booth becomes its id and name', () => {
    expect(
      boothChoiceValues([
        { id: 1n, name: 'Standard' },
        { id: 2n, name: null },
      ]),
    ).toEqual([
      { id: 1n, name: 'Standard' },
      { id: 2n, name: null },
    ]);
  });
});

describe('event_booth_register redirect (event_booth.py:33-36)', () => {
  test('joins the booth ids with a comma and encodes the query', () => {
    expect(buildBoothRegisterFormUrl(7n, ['4', '2'], 3n)).toBe(
      '/event/7/booth/register_form?booth_ids=4%2C2&booth_category_id=3',
    );
  });

  test('one booth encodes no comma', () => {
    expect(buildBoothRegisterFormUrl(1n, ['9'], 2n)).toBe(
      '/event/1/booth/register_form?booth_ids=9&booth_category_id=2',
    );
  });
});
