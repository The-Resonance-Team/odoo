// Ported from addons/account/tests/test_fiscal_position.py: test_10_fp_country, test_get_first_fiscal_position,
// test_fiscal_position_vat_matching and the sort of test_get_fiscal_position_child_company_user, plus the
// company-specific-before-sequence rule and the validators of `_get_fpos_validation_functions`.
import { describe, expect, test } from 'bun:test';

import {
  convertZipValues,
  getFirstMatchingFpos,
  getFiscalPosition,
  hasVat,
} from '@odoo/pkg-tax/fiscal-position';

import { BE_VAT, company, fpos, partner } from './fiscal-position-fixtures';

describe('test_10_fp_country', () => {
  const beNat = fpos('be_nat', 10, { countryId: 'BE' });
  const frB2b = fpos('fr_b2b', 40, { countryId: 'FR', vatRequired: true });
  const frB2c = fpos('fr_b2c', 50, { countryId: 'FR' });
  // `copy(dict(zip_from=0, zip_to=5000))`: int 0 is falsy, so create does not pad; stored as '0' and '5000'.
  const zip100 = fpos('fr_b2b_zip100', 1, {
    countryId: 'FR',
    vatRequired: true,
    zipFrom: '0',
    zipTo: '5000',
  });
  const state = fpos('fr_b2b_state', 1, {
    countryId: 'FR',
    vatRequired: true,
    stateIds: ['FR-ST'],
  });
  const george = (fields = {}) => partner({ countryId: 'FR', vat: BE_VAT, ...fields });
  const get = (positions: Parameters<typeof getFiscalPosition>[0], p = george()) =>
    getFiscalPosition(positions, p, company());

  test('lower sequence wins when country and VAT match', () => {
    expect(get([beNat, frB2b, frB2c], partner({ countryId: 'BE' }))).toBe('be_nat');
  });

  test('zip range', () => {
    const positions = [beNat, frB2b, frB2c, zip100];
    expect(get(positions, george({ zip: '6000' }))).toBe('fr_b2b');
    expect(get(positions, george({ zip: '1234' }))).toBe('fr_b2b_zip100');
  });

  test('states', () => {
    const positions = [beNat, frB2b, frB2c, zip100, state];
    expect(get(positions)).toBe('fr_b2b');
    expect(get(positions, george({ stateId: 'FR-ST' }))).toBe('fr_b2b_state');
  });

  test('a forced position has max precedence', () => {
    const p = george({ stateId: 'FR-ST', manualFiscalPositionId: 'be_nat' });
    expect(get([beNat, frB2b, frB2c, zip100, state], p)).toBe('be_nat');
  });

  test('the string zip_from "0" is padded on create, the int 0 is not', () => {
    expect(convertZipValues('0', '5000')).toEqual(['0000', '5000']);
  });
});

test('test_get_first_fiscal_position', () => {
  const positions = [1, 2].map((s) => fpos(`fp_${s}`, s, { countryId: 'BE' }));
  expect(getFiscalPosition(positions, partner({ countryId: 'BE', vat: BE_VAT }), company())).toBe(
    'fp_1',
  );
});

describe('test_fiscal_position_vat_matching', () => {
  const positions = [fpos('fp_vat', 10, { vatRequired: true }), fpos('fp_no_vat', 20)];
  test.each([
    [BE_VAT, 'fp_vat'],
    ['/', 'fp_no_vat'],
    ['', 'fp_no_vat'],
  ])('vat %p -> %p', (vat, expected) => {
    expect(getFiscalPosition(positions, partner({ countryId: 'BE', vat }), company())).toBe(
      expected,
    );
  });

  test('has_vat: exact values, no trimming or case folding', () => {
    expect([null, '', '/', 'na', 'NA'].map(hasVat)).toEqual([false, false, false, false, false]);
    expect(['Na', ' / ', 'n/a', 'NA ', BE_VAT].map(hasVat)).toEqual([true, true, true, true, true]);
  });
});

describe('company specific first, then sequence (test_get_fiscal_position_child_company_user)', () => {
  const child = { companyId: 'child', companyParentIds: ['parent', 'child'], countryId: 'BE' };
  const parent = { companyId: 'parent', companyParentIds: ['parent'], countryId: 'BE' };
  const childCompany = company({ parentIds: ['parent', 'child'] });
  const be = partner({ countryId: 'BE' });

  test('two child positions: the lower sequence', () => {
    const positions = [fpos('fp1', 10, child), fpos('fp2', 20, child)];
    expect(getFiscalPosition(positions, be, childCompany)).toBe('fp1');
  });

  test('a child position wins over a parent one with a lower sequence', () => {
    const positions = [fpos('parent', 1, parent), fpos('child', 99, child)];
    expect(getFiscalPosition(positions, be, childCompany)).toBe('child');
  });

  test('positions of a company outside parent_ids are not searched', () => {
    const positions = [fpos('main', 1, { countryId: 'BE' }), fpos('child', 9, child)];
    expect(getFiscalPosition(positions, be, childCompany)).toBe('child');
  });

  test('equal depth and sequence keep the given order (stable sort)', () => {
    const positions = ['b', 'c', 'a'].map((id) => fpos(id, 10, child));
    expect(getFirstMatchingFpos(positions, be)).toBe('b');
  });
});

describe('validators', () => {
  test('state: a partner without state fails a position with states', () => {
    expect(getFirstMatchingFpos([fpos('s', 1, { stateIds: ['AU-NSW'] })], partner())).toBeNull();
  });

  test('country group: membership is the caller-provided list, excluded states fail', () => {
    const group = fpos('g', 1, { countryGroupId: 'grp', countryGroupExcludeStateIds: ['AU-TAS'] });
    const inGroup = { countryId: 'AU', countryGroupIds: ['grp'] };
    expect(getFirstMatchingFpos([group], partner(inGroup))).toBe('g');
    expect(getFirstMatchingFpos([group], partner({ ...inGroup, stateId: 'AU-NSW' }))).toBe('g');
    expect(getFirstMatchingFpos([group], partner({ ...inGroup, stateId: 'AU-TAS' }))).toBeNull();
    expect(getFirstMatchingFpos([group], partner({ countryId: 'AU' }))).toBeNull();
  });

  test('country: a partner without country fails a position with a country', () => {
    expect(getFirstMatchingFpos([fpos('c', 1, { countryId: 'BE' })], partner())).toBeNull();
  });
});
