import { describe, expect, test } from 'bun:test';

import {
  NORTH_NORTHEAST_MIDWEST,
  SOUTH_SOUTHEAST,
  brFiscalPositionBranch,
  fiscalPositionDomain,
  getBrFiscalPosition,
  type BrFiscalPositionParty,
} from '@odoo/addon-l10n-br';

// Mirrors odoo-old/addons/l10n_br/tests/test_l10n_br_fiscal_position.py and
// models/account_fiscal_position.py:24-43.
const br = { code: 'BR' };
const us = { code: 'US' };
const sp = { id: 1, code: 'SP' };
const ba = { id: 2, code: 'BA' };
const pr = { id: 3, code: 'PR' };
const company = { id: 10, country: br, state: sp };

function party(
  state: typeof sp | null,
  manual: string | null = null,
): BrFiscalPositionParty<string> {
  return { country: br, state, manualFiscalPosition: manual };
}

describe('Brazilian fiscal position selection', () => {
  test('region sets match the Odoo constants', () => {
    expect([...SOUTH_SOUTHEAST].sort()).toEqual(['ES', 'MG', 'PR', 'RJ', 'RS', 'SC', 'SP']);
    expect(NORTH_NORTHEAST_MIDWEST.size).toBe(20);
    expect(NORTH_NORTHEAST_MIDWEST.has('BA')).toBe(true);
    expect(NORTH_NORTHEAST_MIDWEST.has('SP')).toBe(false);
  });

  test('same state is internal, South/Southeast to the rest is ss_nnm, else interstate', () => {
    expect(brFiscalPositionBranch(company, party(sp))).toBe('internal');
    expect(brFiscalPositionBranch(company, party(ba))).toBe('ss_nnm');
    expect(brFiscalPositionBranch({ ...company, state: ba }, party(sp))).toBe('interstate');
    expect(brFiscalPositionBranch(company, party(pr))).toBe('interstate');
  });

  test('two empty states compare equal like Odoo recordsets', () => {
    expect(brFiscalPositionBranch({ ...company, state: null }, party(null))).toBe('internal');
  });

  test('non-Brazilian company or delivery falls back to the base implementation', () => {
    expect(brFiscalPositionBranch({ ...company, country: us }, party(sp))).toBe('super');
    expect(
      brFiscalPositionBranch(company, { country: us, state: sp, manualFiscalPosition: null }),
    ).toBe('super');
  });

  test('manual position on delivery wins over partner, which wins over state logic', () => {
    expect(brFiscalPositionBranch(company, party(sp, 'fp-5'), party(ba, 'fp-6'))).toBe('manual');
    expect(brFiscalPositionBranch(company, party(sp, 'fp-5'), party(ba))).toBe('manual');
    expect(brFiscalPositionBranch(company, party(sp), party(ba, 'fp-6'))).toBe('manual');
  });

  test('getBrFiscalPosition searches with the Odoo domain and limit', () => {
    const calls: unknown[] = [];
    const result = getBrFiscalPosition({
      company,
      partner: party(ba),
      search: (domain, limit) => {
        calls.push([domain, limit]);
        return 'found';
      },
    });
    expect(result).toBe('found');
    expect(calls).toEqual([
      [
        [
          ['l10n_br_fp_type', '=', 'ss_nnm'],
          ['company_id', '=', 10],
        ],
        1,
      ],
    ]);
  });

  test('a manual position short-circuits the search, and a non-BR record uses base', () => {
    const search = () => {
      throw new Error('should not search');
    };
    expect(getBrFiscalPosition({ company, partner: party(sp, 'fp-7'), search })).toBe('fp-7');
    expect(
      getBrFiscalPosition({
        company,
        partner: party(sp, 'fp-7'),
        delivery: party(ba, 'fp-8'),
        search,
      }),
    ).toBe('fp-8');
    expect(
      getBrFiscalPosition({
        company: { ...company, country: us },
        partner: party(sp),
        search,
        base: () => 'base-result',
      }),
    ).toBe('base-result');
  });

  test('domain builder is the Odoo search domain', () => {
    expect(fiscalPositionDomain('interstate', 42)).toEqual({
      domain: [
        ['l10n_br_fp_type', '=', 'interstate'],
        ['company_id', '=', 42],
      ],
      limit: 1,
    });
  });
});
