import { describe, expect, test } from 'bun:test';

import {
  computeMailingDomain,
  FALSE_DOMAIN,
  FALLBACK_DOMAIN,
  formatMailingDomain,
  mailingFilterDomainIsChecked,
  mailingFiltersMatchModel,
  orDomains,
  parseMailingDomain,
  parseMailingFilterDomain,
  TRUE_DOMAIN,
} from '../index';

describe('_parse_mailing_domain (mailing.py:1544-1550)', () => {
  test('parses a stored domain', () => {
    expect(parseMailingDomain("[('email', 'ilike', 'x')]")).toEqual([['email', 'ilike', 'x']]);
    expect(parseMailingDomain('[]')).toEqual([]);
  });

  test('any literal_eval error falls back to id in []', () => {
    expect(parseMailingDomain('not a domain')).toEqual(FALLBACK_DOMAIN);
    expect(parseMailingDomain('')).toEqual(FALLBACK_DOMAIN);
    expect(parseMailingDomain(false)).toEqual(FALLBACK_DOMAIN);
    expect(FALLBACK_DOMAIN).toEqual([['id', 'in', []]]);
  });
});

describe('Domain.OR port (domains.py:307-309, 598-752)', () => {
  test('a single domain is unchanged', () => {
    expect(orDomains([[['city', 'ilike', 'LLN']]])).toEqual([['city', 'ilike', 'LLN']]);
  });

  test('two domains become one binary OR in prefix notation', () => {
    expect(orDomains([[['city', 'ilike', 'LLN']], [['email', 'ilike', 'info@odoo.com']]])).toEqual([
      '|',
      ['city', 'ilike', 'LLN'],
      ['email', 'ilike', 'info@odoo.com'],
    ]);
  });

  test('three domains put both operators first', () => {
    expect(orDomains([[['a', '=', 1]], [['b', '=', 2]], [['c', '=', 3]]])).toEqual([
      '|',
      '|',
      ['a', '=', 1],
      ['b', '=', 2],
      ['c', '=', 3],
    ]);
  });

  test('empty domains are TRUE and win the union', () => {
    expect(orDomains([[['a', '=', 1]], []])).toEqual(TRUE_DOMAIN);
    expect(TRUE_DOMAIN).toEqual([[1, '=', 1]]);
  });

  test('no domain is FALSE', () => {
    expect(orDomains([])).toEqual(FALSE_DOMAIN);
    expect(FALSE_DOMAIN).toEqual([[0, '=', 1]]);
  });
});

describe('_compute_mailing_domain (mailing.py:465-473)', () => {
  test('empty without a model', () => {
    expect(
      computeMailingDomain({ mailingModelId: false, filterDomains: ['[]'], defaultDomain: [] }),
    ).toBe('');
  });

  test('the union of the selected dynamic lists', () => {
    expect(
      computeMailingDomain({
        mailingModelId: 1,
        filterDomains: ["[('city', 'ilike', 'LLN')]", "[('email', 'ilike', 'info@odoo.com')]"],
        defaultDomain: [],
      }),
    ).toBe("['|', ('city', 'ilike', 'LLN'), ('email', 'ilike', 'info@odoo.com')]");
  });

  test('a single list keeps its own repr (test_mailing_internals.py:301-303)', () => {
    expect(
      computeMailingDomain({
        mailingModelId: 1,
        filterDomains: ["[('city', 'ilike', 'LLN')]"],
        defaultDomain: [],
      }),
    ).toBe("[('city', 'ilike', 'LLN')]");
  });

  test('the default domain without lists', () => {
    expect(
      computeMailingDomain({
        mailingModelId: 1,
        filterDomains: [],
        defaultDomain: [['list_ids', 'in', [1, 2]]],
      }),
    ).toBe("[('list_ids', 'in', [1, 2])]");
  });
});

describe('_check_mailing_filter_model (mailing.py:268-278)', () => {
  test('every dynamic list must target the mailing model', () => {
    expect(mailingFiltersMatchModel('res.partner', ['res.partner', 'res.partner'])).toBe(true);
    expect(mailingFiltersMatchModel('res.partner', ['res.partner', 'discuss.channel'])).toBe(false);
    expect(mailingFiltersMatchModel('res.partner', [])).toBe(true);
  });
});

describe('_check_mailing_domain (mailing_filter.py:35-43)', () => {
  test('only a non-empty domain is searched', () => {
    expect(mailingFilterDomainIsChecked('[]')).toBe(false);
    expect(mailingFilterDomainIsChecked("[('city', 'ilike', 'LLN')]")).toBe(true);
  });

  test('an unparseable domain is reported instead of searched', () => {
    expect(parseMailingFilterDomain("[('city', 'ilike', 'LLN')]")).toEqual([
      ['city', 'ilike', 'LLN'],
    ]);
    expect(parseMailingFilterDomain('broken')).toBeNull();
  });
});

describe('formatMailingDomain', () => {
  test('prints three-item leaves as tuples and nested values as lists', () => {
    expect(formatMailingDomain([['id', 'in', [1, 2]]])).toBe("[('id', 'in', [1, 2])]");
    expect(formatMailingDomain([])).toBe('[]');
    expect(formatMailingDomain(['|', ['a', '=', true], ['b', '=', null]])).toBe(
      "['|', ('a', '=', True), ('b', '=', None)]",
    );
  });
});
