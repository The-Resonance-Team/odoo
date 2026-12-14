// Ports of Odoo 20 addons/utm/tests/test_utm.py name cases, plus the
// docstring example of _get_unique_names. Expected values are the literals
// Odoo asserts unless a test says derived.
import { describe, expect, test } from 'bun:test';

import {
  computeCampaignNames,
  getUniqueNames,
  planCampaignCreate,
  planNamedCreate,
  splitNameAndCount,
  uniqueNameSearchTerms,
} from '../index';

describe('_split_name_and_count (utm_mixin.py:193-207; test_utm.py:186-196)', () => {
  const cases: [string, [string, number]][] = [
    ['medium', ['medium', 1]],
    ['medium [0]', ['medium', 0]],
    ['medium [1]', ['medium', 1]],
    ['medium [x]', ['medium [x]', 1]],
    ['medium [0', ['medium [0', 1]],
  ];

  for (const [name, expected] of cases) {
    test(`${name} -> ${expected.join(', ')}`, () => {
      expect(splitNameAndCount(name)).toEqual(expected);
    });
  }

  test('false and empty names become the empty string', () => {
    expect(splitNameAndCount(false)).toEqual(['', 1]);
    expect(splitNameAndCount(undefined)).toEqual(['', 1]);
  });
});

describe('_get_unique_names docstring example (utm_mixin.py:139-142)', () => {
  test('test already exists', () => {
    expect(getUniqueNames(['test', 'test [3]', 'bob', 'test', 'test'], new Set(['test']))).toEqual([
      'test [2]',
      'test [3]',
      'bob',
      'test [4]',
      'test [5]',
    ]);
  });

  test('search terms drop the counter part', () => {
    expect(uniqueNameSearchTerms(['test', 'test [3]', 'bob', 'test'])).toEqual(['test', 'bob']);
  });
});

type AssignNames = (names: (string | undefined)[], existing: Set<string>) => (string | false)[];

const sourceAssign: AssignNames = (names, existing) => planNamedCreate(names, existing);
const campaignAssign: AssignNames = (names, existing) =>
  planCampaignCreate(
    names.map((name) => ({ name })),
    existing,
  ).map((vals) => vals.name ?? false);

describe('test_name_generation (test_utm.py:85-134)', () => {
  for (const { model, assign } of [
    { model: 'utm.source', assign: sourceAssign },
    { model: 'utm.medium', assign: sourceAssign },
    { model: 'utm.campaign', assign: campaignAssign },
  ]) {
    test(`${model}: counters are unique and fill holes in order`, () => {
      const existing = new Set<string>();
      const create = (names: (string | undefined)[]) => {
        const assigned = assign(names, existing);
        for (const name of assigned) {
          if (name) existing.add(name);
        }
        return assigned;
      };

      expect(create(['UTM new'])).toEqual(['UTM new']);
      expect(create(['UTM 1', 'UTM 2', 'UTM new', 'UTM new', 'UTM new [0]'])).toEqual([
        'UTM 1',
        'UTM 2',
        'UTM new [2]',
        'UTM new [3]',
        'UTM new [4]',
      ]);

      // (utm_0 | utm_3 | utm_4).unlink() (test_utm.py:116)
      existing.delete('UTM new');
      existing.delete('UTM new [2]');
      existing.delete('UTM new [3]');

      expect(create(['UTM new', 'UTM new', 'UTM new', 'UTM new'])).toEqual([
        'UTM new',
        'UTM new [2]',
        'UTM new [3]',
        'UTM new [5]',
      ]);

      // No ilike-based duplicate: "UTM ne" shares a prefix with "UTM new".
      expect(create(['UTM ne'])).toEqual(['UTM ne']);
      // copy() goes through create again (test_utm.py:130-134).
      expect(create(['UTM ne'])).toEqual(['UTM ne [2]']);
    });
  }

  test('campaign quick creation with a title (test_utm.py:136-140)', () => {
    // At this point the campaign set holds "UTM ne" and "UTM ne [2]". create
    // leaves the name unset; _compute_name derives it from the title.
    const existing = new Set(['UTM ne', 'UTM ne [2]']);
    expect(planCampaignCreate([{ title: 'UTM ne' }], existing)).toEqual([{ title: 'UTM ne' }]);
    expect(computeCampaignNames(['UTM ne'], existing)).toEqual(['UTM ne [3]']);
  });
});

describe('test_name_generation_duplicate_marks (test_utm.py:142-184)', () => {
  test('explicit counters are respected, then incremented', () => {
    const existing = new Set<string>();
    const create = (names: string[]) => {
      const assigned = planNamedCreate(names, existing);
      for (const name of assigned) {
        if (name) existing.add(name);
      }
      return assigned;
    };

    // The write() assertions at test_utm.py:150-163 do not run
    // _get_unique_names; only the create calls below are pure behavior.
    expect(create(['MarkTest [2]'])).toEqual(['MarkTest [2]']);
    expect(create(['BatchTest [2]', 'BatchTest [2]', 'BatchTest [2]', 'BatchTest [2]'])).toEqual([
      'BatchTest [2]',
      'BatchTest',
      'BatchTest [3]',
      'BatchTest [4]',
    ]);
    expect(create(['NoDupBatch [2]', 'NoDupBatch [4]', 'NoDupBatch [6]', 'Margoulin'])).toEqual([
      'NoDupBatch [2]',
      'NoDupBatch [4]',
      'NoDupBatch [6]',
      'Margoulin',
    ]);
  });
});

describe('utm.campaign create and compute (utm_campaign.py:36-53; test_utm.py:12-23)', () => {
  test('create keeps a title and a forced name', () => {
    expect(
      planCampaignCreate(
        [{ title: 'Title' }, { name: 'ForcedName', title: 'WithTitle' }],
        new Set(),
      ),
    ).toEqual([{ title: 'Title' }, { name: 'ForcedName', title: 'WithTitle' }]);
  });

  test('a missing title falls back to the name', () => {
    expect(planCampaignCreate([{ name: 'OnlyName' }], new Set())).toEqual([
      { name: 'OnlyName', title: 'OnlyName' },
    ]);
  });

  test('_compute_name skips the campaign itself and appends a counter', () => {
    // The caller excludes the record through utm_check_skip_record_ids, so
    // the existing set still holds the other "ForcedName" campaign.
    const existing = new Set(['ForcedName']);
    expect(computeCampaignNames(['ForcedName'], existing)).toEqual(['ForcedName [2]']);
    // Recomputing is stable (test_utm.py:22-23 asserts the same value twice).
    expect(computeCampaignNames(['ForcedName'], existing)).toEqual(['ForcedName [2]']);
  });

  test('medium and source create assign a falsy name too', () => {
    expect(planNamedCreate([undefined], new Set())).toEqual([false]);
  });
});
