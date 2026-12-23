import { describe, expect, test } from 'bun:test';

import {
  SG_GST_CODES_REQUIRING_ADDRESS,
  SG_TAX_CATEGORIES,
  isSgTaxCategory,
  sgRequiresSellerAddress,
} from '@odoo/addon-l10n-sg-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_sg_ubl_pint/models/account_edi_xml_pint_sg.py:6-7.

describe('Singapore GST category sets', () => {
  test('the fourteen accepted tax categories', () => {
    expect([...SG_TAX_CATEGORIES].sort()).toEqual(
      [
        'SR',
        'SRCA-S',
        'SRCA-C',
        'SROVR-RS',
        'SRRC',
        'SROVR-LVG',
        'SRLVG',
        'ZR',
        'ES33',
        'ESN33',
        'DS',
        'OS',
        'NG',
        'NA',
      ].sort(),
    );
  });

  test('nine codes require the seller address', () => {
    expect([...SG_GST_CODES_REQUIRING_ADDRESS].sort()).toEqual(
      ['SR', 'SRCA-S', 'SRCA-C', 'ZR', 'SRRC', 'SROVR-RS', 'SROVR-LVG', 'SRLVG', 'NA'].sort(),
    );
    for (const code of SG_GST_CODES_REQUIRING_ADDRESS) {
      expect(SG_TAX_CATEGORIES.has(code)).toBe(true);
    }
  });

  test('category membership', () => {
    expect(isSgTaxCategory('SR')).toBe(true);
    expect(isSgTaxCategory('NA')).toBe(true);
    expect(isSgTaxCategory('O')).toBe(false);
    expect(isSgTaxCategory('SA')).toBe(false);
    expect(isSgTaxCategory(undefined)).toBe(false);
    expect(isSgTaxCategory(null)).toBe(false);
  });

  test('address membership', () => {
    expect(sgRequiresSellerAddress('SR')).toBe(true);
    expect(sgRequiresSellerAddress('ZR')).toBe(true);
    expect(sgRequiresSellerAddress('NA')).toBe(true);
    // In the category set but not in the address set.
    expect(sgRequiresSellerAddress('NG')).toBe(false);
    expect(sgRequiresSellerAddress('OS')).toBe(false);
    expect(sgRequiresSellerAddress('O')).toBe(false);
    expect(sgRequiresSellerAddress(undefined)).toBe(false);
  });
});
