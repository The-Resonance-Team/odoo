import { describe, expect, test } from 'bun:test';

import {
  computeDefaultSubscriptionCommands,
  computeName,
  computeOptOut,
  getContextActiveListId,
  normalizeListIdsCommands,
  planContactCreate,
  planOptOutSearch,
} from '../index';

describe('mailing.contact name and opt-out computes', () => {
  test('_compute_name joins the non-empty parts (mailing_contact.py:97-102)', () => {
    expect(computeName({ firstName: 'Ada', lastName: 'Lovelace' })).toBe('Ada Lovelace');
    expect(computeName({ firstName: 'Ada', lastName: false })).toBe('Ada');
    expect(computeName({ firstName: false, lastName: false })).toBeNull();
  });

  test('_get_context_active_list_id wants exactly one id (mailing_contact.py:114-121)', () => {
    expect(getContextActiveListId([3])).toBe(3);
    expect(getContextActiveListId([3, 4])).toBeNull();
    expect(getContextActiveListId(undefined)).toBeNull();
    expect(getContextActiveListId(3)).toBeNull();
  });

  test('_compute_opt_out reads the active list subscriptions (mailing_contact.py:104-112)', () => {
    const subscriptions = [
      { listId: 1, optOut: false },
      { listId: 2, optOut: true },
    ];
    expect(computeOptOut({ activeListId: 2, subscriptions })).toBe(true);
    expect(computeOptOut({ activeListId: 1, subscriptions })).toBe(false);
    expect(computeOptOut({ activeListId: null, subscriptions })).toBe(false);
  });

  test('_search_opt_out only supports in (mailing_contact.py:83-95)', () => {
    expect(planOptOutSearch({ operator: '=', value: true, contextListIds: [1] })).toEqual({
      kind: 'not-implemented',
    });
    expect(planOptOutSearch({ operator: 'in', value: true, contextListIds: [1] })).toEqual({
      kind: 'subscriptions',
      listId: 1,
    });
    expect(planOptOutSearch({ operator: 'in', value: true, contextListIds: null })).toEqual({
      kind: 'false',
    });
  });
});

describe('mailing.contact.create (mailing_contact.py:162-223)', () => {
  test('list ids are collected from int, link and set commands', () => {
    expect(normalizeListIdsCommands([4, 2, [4, 3]])).toEqual([4, 2, 3]);
    expect(normalizeListIdsCommands([[6, 0, [7, 8]]])).toEqual([7, 8]);
    expect(normalizeListIdsCommands([[0, 0, { list_id: 1 }]])).toBeNull();
    expect(normalizeListIdsCommands([])).toEqual([]);
  });

  test('list_ids become subscription creates', () => {
    expect(planContactCreate([{ list_ids: [4, 2, [4, 3], 2] }], [])).toEqual({
      ok: true,
      values: [
        {
          subscription_ids: [
            [0, 0, { list_id: 4 }],
            [0, 0, { list_id: 2 }],
            [0, 0, { list_id: 3 }],
          ],
        },
      ],
    });
  });

  test('an unconvertible command keeps list_ids', () => {
    expect(planContactCreate([{ list_ids: [[0, 0, { list_id: 1 }]] }], [])).toEqual({
      ok: true,
      values: [{ list_ids: [[0, 0, { list_id: 1 }]] }],
    });
  });

  test('default lists fill explicit subscriptions', () => {
    expect(planContactCreate([{ subscription_ids: [[0, 0, { list_id: 1 }]] }], [1, 2])).toEqual({
      ok: true,
      values: [
        {
          subscription_ids: [
            [0, 0, { list_id: 1 }],
            [0, 0, { list_id: 2 }],
          ],
        },
      ],
    });
  });

  test('both list_ids and subscription_ids is an error', () => {
    expect(planContactCreate([{ list_ids: [4, 1], subscription_ids: [] }], [])).toEqual({
      ok: false,
      error: 'both-list-ids-and-subscription-ids',
    });
  });
});

describe('default_get subscription commands (mailing_contact.py:29-42)', () => {
  test('default lists become create commands when subscription_ids is requested and empty', () => {
    expect(
      computeDefaultSubscriptionCommands({
        requestedFields: ['subscription_ids'],
        currentSubscriptionIds: [],
        resultHasDefaultListIds: false,
        defaultListIds: [1, 2],
      }),
    ).toEqual([
      [0, 0, { list_id: 1 }],
      [0, 0, { list_id: 2 }],
    ]);
  });

  test('nothing is added when the field is not requested, not empty or already defaulted', () => {
    const base = {
      currentSubscriptionIds: [] as unknown[],
      resultHasDefaultListIds: false,
      defaultListIds: [1],
    };
    expect(computeDefaultSubscriptionCommands({ ...base, requestedFields: [] })).toBeNull();
    expect(
      computeDefaultSubscriptionCommands({
        ...base,
        requestedFields: ['subscription_ids'],
        currentSubscriptionIds: [1],
      }),
    ).toBeNull();
    expect(
      computeDefaultSubscriptionCommands({
        ...base,
        requestedFields: ['subscription_ids'],
        resultHasDefaultListIds: true,
      }),
    ).toBeNull();
    expect(
      computeDefaultSubscriptionCommands({
        ...base,
        requestedFields: ['subscription_ids'],
        defaultListIds: 1,
      }),
    ).toBeNull();
  });
});
