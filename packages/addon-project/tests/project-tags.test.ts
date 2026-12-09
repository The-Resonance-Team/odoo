import { describe, expect, test } from 'bun:test';

import {
  arrangeTagListById,
  findExistingTagByName,
  getRemainingTagSearchLimit,
  restrictTagDomain,
  toTagNameSearchResult,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_tags.py
//   formatted_read_group :34-39, search_read :41-47,
//   arrange_tag_list_by_id :49-66, name_search :68-112, name_create :114-119.

describe('arrangeTagListById (project_tags.py:49-66)', () => {
  test('reorders by the id sequence and skips missing ids', () => {
    expect(
      arrangeTagListById(
        [
          { id: 3n, name: 'c' },
          { id: 1n, name: 'a' },
          { id: 2n, name: 'b' },
        ],
        [2n, 3n, 9n, 1n],
      ),
    ).toEqual([
      { id: 2n, name: 'b' },
      { id: 3n, name: 'c' },
      { id: 1n, name: 'a' },
    ]);
  });

  test('an empty order gives an empty list', () => {
    expect(arrangeTagListById([{ id: 1n }], [])).toEqual([]);
  });
});

describe('getRemainingTagSearchLimit (project_tags.py:110-111)', () => {
  test('completes the search only under the limit', () => {
    expect(getRemainingTagSearchLimit(3, 5)).toBe(2);
    expect(getRemainingTagSearchLimit(5, 5)).toBe(0);
    expect(getRemainingTagSearchLimit(6, 5)).toBe(0);
  });
});

describe('toTagNameSearchResult (project_tags.py:112)', () => {
  test('returns id and display name pairs', () => {
    expect(
      toTagNameSearchResult([
        { id: 1n, displayName: '4 Legged' },
        { id: 2n, displayName: 'Horned' },
      ]),
    ).toEqual([
      [1n, '4 Legged'],
      [2n, 'Horned'],
    ]);
  });
});

describe('findExistingTagByName (project_tags.py:114-119)', () => {
  const tags = [{ name: 'Corkscrew tailed' }, { name: 'Horned' }];

  test('matches case-insensitively and trims the input', () => {
    expect(findExistingTagByName(tags, ' corkscrew TAILED ')).toEqual({
      name: 'Corkscrew tailed',
    });
  });

  test('an unknown name is null', () => {
    expect(findExistingTagByName(tags, '4 Legged')).toBeNull();
  });
});

describe('restrictTagDomain (project_tags.py:36-39, :43-46)', () => {
  test('a null domain is ANDed with the tag ids', () => {
    expect(restrictTagDomain(null, [4n, 5n])).toEqual({
      op: 'and',
      operands: [[], { field: 'id', operator: 'in', value: [4n, 5n] }],
    });
  });

  test('an existing domain is kept and not mutated', () => {
    const domain = [{ field: 'project_ids', operator: 'in', value: [1n] }];
    const result = restrictTagDomain(domain, [4n]);
    expect(result.operands[0]).toEqual(domain);
    expect(domain).toHaveLength(1);
  });
});
