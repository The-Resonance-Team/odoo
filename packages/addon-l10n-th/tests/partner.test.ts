import { describe, expect, test } from 'bun:test';

import {
  TH_COMPANY_TYPES,
  TH_PARTNER_TITLES,
  computeIsCompanyTh,
  computeThAddressNoCountry,
  computeThBranchName,
  thVatRequiredValid,
} from '../index';

describe('TH partner helpers', () => {
  // l10n_th/tests/test_res_partner.py: the TH VAT decides company vs individual.
  test('a Thai VAT starting with 0 keeps the partner a company', () => {
    expect(computeIsCompanyTh({ countryCode: 'TH', vat: '0107537002443', isCompany: true })).toBe(
      true,
    );
  });

  test('a Thai citizen ID turns the partner into an individual', () => {
    expect(computeIsCompanyTh({ countryCode: 'TH', vat: '1103900016621', isCompany: true })).toBe(
      false,
    );
  });

  test('a Thai partner without a VAT is an individual, like an empty string', () => {
    expect(computeIsCompanyTh({ countryCode: 'TH', vat: null, isCompany: true })).toBe(false);
    expect(computeIsCompanyTh({ countryCode: 'TH', vat: '', isCompany: true })).toBe(false);
  });

  test('a non-Thai partner keeps the base value', () => {
    expect(computeIsCompanyTh({ countryCode: 'VN', vat: '1103900016621', isCompany: true })).toBe(
      true,
    );
    expect(computeIsCompanyTh({ countryCode: null, vat: null, isCompany: false })).toBe(false);
  });

  test('the branch name is only computed for Thai companies', () => {
    expect(computeThBranchName({ isCompany: true, countryCode: 'TH', branchCode: '00001' })).toBe(
      'Branch 00001',
    );
    expect(computeThBranchName({ isCompany: true, countryCode: 'TH', branchCode: '00000' })).toBe(
      'Headquarter',
    );
    expect(computeThBranchName({ isCompany: true, countryCode: 'TH', branchCode: null })).toBe(
      'Headquarter',
    );
    expect(computeThBranchName({ isCompany: false, countryCode: 'TH', branchCode: '00001' })).toBe(
      '',
    );
    expect(computeThBranchName({ isCompany: true, countryCode: 'VN', branchCode: '00001' })).toBe(
      '',
    );
  });

  test('a Thai address drops its last comma-separated part (the country)', () => {
    expect(computeThAddressNoCountry('123 Sukhumvit, Bangkok, Thailand', 'TH')).toBe(
      '123 Sukhumvit, Bangkok',
    );
    expect(computeThAddressNoCountry('123 Sukhumvit, Bangkok, Thailand', 'VN')).toBe(
      '123 Sukhumvit, Bangkok, Thailand',
    );
    expect(computeThAddressNoCountry('', 'TH')).toBe('');
    expect(computeThAddressNoCountry('Thailand', 'TH')).toBe('');
  });

  test('a Thai individual does not satisfy a VAT-required fiscal position', () => {
    expect(thVatRequiredValid(true, { countryCode: 'TH', isCompany: true })).toBe(true);
    expect(thVatRequiredValid(true, { countryCode: 'TH', isCompany: false })).toBe(false);
    expect(thVatRequiredValid(false, { countryCode: 'TH', isCompany: true })).toBe(false);
    expect(thVatRequiredValid(true, { countryCode: 'VN', isCompany: false })).toBe(true);
  });

  test('the title and company type selections are the Odoo ones', () => {
    expect(TH_PARTNER_TITLES).toEqual([
      ['khun', 'Khun'],
      ['mr', 'Mr.'],
      ['ms', 'Ms.'],
      ['mrs', 'Mrs.'],
    ]);
    expect(TH_COMPANY_TYPES).toHaveLength(7);
    expect(TH_COMPANY_TYPES[1]).toEqual(['pub_company_ltd', 'Public Company Limited']);
  });
});
