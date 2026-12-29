import { describe, expect, test } from 'bun:test';

import {
  computeListDisplayName,
  computeMailingListDefaultDomain,
  sortMailingListsForMerge,
} from '../index';

describe('mailing.list display and merge order', () => {
  test('_compute_display_name shows recipients only in a formatted context (mailing_list.py:128-136)', () => {
    expect(
      computeListDisplayName({ name: 'News', contactCount: 3, formattedDisplayName: true }),
    ).toBe('News\t --3 Recipients--');
    expect(
      computeListDisplayName({ name: 'News', contactCount: 3, formattedDisplayName: false }),
    ).toBe('News');
  });

  test('the merge destination is the biggest list, then the most mailed, then the lowest id (mailing_list.py:204-220)', () => {
    const lists = [
      { id: 1, contactCount: 2, mailingCount: 5 },
      { id: 2, contactCount: 5, mailingCount: 1 },
      { id: 3, contactCount: 5, mailingCount: 4 },
      { id: 4, contactCount: 5, mailingCount: 4 },
    ];
    expect(sortMailingListsForMerge(lists).map((list) => list.id)).toEqual([3, 4, 2, 1]);
  });

  test('the default recipient domain is the mailing lists (mailing_list.py:427-428)', () => {
    expect(computeMailingListDefaultDomain([1, 2])).toEqual(['list_ids', 'in', [1, 2]]);
  });
});
