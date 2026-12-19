import { describe, expect, test } from 'bun:test';

import {
  SEARCH_DEFAULT_LIMIT,
  buildPartnerSearchDomain,
  normalizeSearchTerms,
  planPartnerSearch,
} from '@odoo/addon-mail-plugin';

// Odoo 20 source: addons/mail_plugin/controllers/mail_plugin.py.
// search_records :80-98, _search_records :100-133.

describe('normalizeSearchTerms (mail_plugin.py:90-94)', () => {
  test('a string query becomes a one-term list', () => {
    expect(normalizeSearchTerms('alice')).toEqual(['alice']);
  });

  test('terms shorter than three characters are dropped', () => {
    expect(normalizeSearchTerms(['ab', 'abc', 'abcd'])).toEqual(['abc', 'abcd']);
    expect(normalizeSearchTerms('ab')).toEqual([]);
    expect(normalizeSearchTerms('')).toEqual([]);
  });
});

describe('buildPartnerSearchDomain (_search_records, mail_plugin.py:113-124)', () => {
  test('one term ORs the four leaves in Odoo order', () => {
    expect(buildPartnerSearchDomain(['alice'], [])).toEqual({
      kind: 'or',
      groups: [
        [
          { field: 'email_normalized', operator: 'ilike', value: 'alice' },
          { field: 'complete_name', operator: 'ilike', value: 'alice' },
          { field: 'ref', operator: '=', value: 'alice' },
          { field: 'email', operator: 'ilike', value: 'alice' },
        ],
      ],
    });
  });

  test('each term is its own group and alias emails are skipped', () => {
    expect(buildPartnerSearchDomain(['alice', 'bob', 'carol'], ['bob'])).toEqual({
      kind: 'or',
      groups: [
        [
          { field: 'email_normalized', operator: 'ilike', value: 'alice' },
          { field: 'complete_name', operator: 'ilike', value: 'alice' },
          { field: 'ref', operator: '=', value: 'alice' },
          { field: 'email', operator: 'ilike', value: 'alice' },
        ],
        [
          { field: 'email_normalized', operator: 'ilike', value: 'carol' },
          { field: 'complete_name', operator: 'ilike', value: 'carol' },
          { field: 'ref', operator: '=', value: 'carol' },
          { field: 'email', operator: 'ilike', value: 'carol' },
        ],
      ],
    });
  });

  test('all-alias terms leave Domain.FALSE', () => {
    expect(buildPartnerSearchDomain(['bob'], ['bob'])).toEqual({ kind: 'false', groups: [] });
    expect(buildPartnerSearchDomain([], [])).toEqual({ kind: 'false', groups: [] });
  });
});

describe('planPartnerSearch (search_records, mail_plugin.py:80-98)', () => {
  test('a model outside the read whitelist is forbidden', () => {
    expect(
      planPartnerSearch({ model: 'res.users', query: 'alice', findAliases: () => [] }),
    ).toEqual({ kind: 'forbidden', model: 'res.users', allowedModels: ['res.partner'] });
  });

  test('no term of three characters or more returns an empty result', () => {
    expect(
      planPartnerSearch({ model: 'res.partner', query: ['ab'], findAliases: () => [] }),
    ).toEqual({
      kind: 'empty',
      records: [],
      count: 0,
    });
  });

  test('a partner search keeps the terms, the alias-filtered domain and the default limit', () => {
    expect(
      planPartnerSearch({
        model: 'res.partner',
        query: 'alice',
        findAliases: () => [],
      }),
    ).toEqual({
      kind: 'search',
      model: 'res.partner',
      domain: {
        kind: 'or',
        groups: [
          [
            { field: 'email_normalized', operator: 'ilike', value: 'alice' },
            { field: 'complete_name', operator: 'ilike', value: 'alice' },
            { field: 'ref', operator: '=', value: 'alice' },
            { field: 'email', operator: 'ilike', value: 'alice' },
          ],
        ],
      },
      limit: SEARCH_DEFAULT_LIMIT,
    });
  });

  test('a given limit is kept', () => {
    const plan = planPartnerSearch({
      model: 'res.partner',
      query: 'alice',
      limit: 5,
      findAliases: () => [],
    });
    expect(plan.kind === 'search' && plan.limit).toBe(5);
  });

  test('alias terms are passed to _find_aliases as given', () => {
    let seen: readonly string[] = [];
    planPartnerSearch({
      model: 'res.partner',
      query: ['Alice@Example.com', 'bob'],
      findAliases: (terms) => {
        seen = terms;
        return ['bob'];
      },
    });
    expect(seen).toEqual(['Alice@Example.com', 'bob']);
  });
});
