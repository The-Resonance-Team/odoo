import { describe, expect, test } from 'bun:test';

import {
  classifiedTaxCategories,
  computeRequiresExemptionReasonForSa,
  taxCategoryNode,
  showExemptionReason,
  zatcaTaxCategoryCode,
  zatcaTaxExemptionReason,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py:311-370
// and account_tax.py:21-41. The Saudi tax data comes from
// data/template/account.tax-sa.csv.

const SAUDI_SUPPLIER = { countryCode: 'SA' };
const SAUDI_CUSTOMER = { countryCode: 'SA' };

describe('ZATCA tax category code (zatca_ubl_mixin.py:311-335)', () => {
  test('a taxed line is standard rated', () => {
    expect(zatcaTaxCategoryCode(SAUDI_CUSTOMER, SAUDI_SUPPLIER, { amount: 15 })).toBe('S');
  });

  test('exemption codes are exempted', () => {
    expect(
      zatcaTaxCategoryCode(SAUDI_CUSTOMER, SAUDI_SUPPLIER, {
        amount: 0,
        ublCiiTaxExemptionReasonCode: 'VATEX-SA-29',
      }),
    ).toBe('E');
    expect(
      zatcaTaxCategoryCode(SAUDI_CUSTOMER, SAUDI_SUPPLIER, {
        amount: 0,
        ublCiiTaxExemptionReasonCode: 'VATEX-SA-29-7',
      }),
    ).toBe('E');
    expect(
      zatcaTaxCategoryCode(SAUDI_CUSTOMER, SAUDI_SUPPLIER, {
        amount: 0,
        ublCiiTaxExemptionReasonCode: 'VATEX-SA-30',
      }),
    ).toBe('E');
  });

  test('zero-rate codes are zero rated', () => {
    for (const code of [
      'VATEX-SA-32',
      'VATEX-SA-34-1',
      'VATEX-SA-35',
      'VATEX-SA-EDU',
      'VATEX-SA-HEA',
    ]) {
      expect(
        zatcaTaxCategoryCode(SAUDI_CUSTOMER, SAUDI_SUPPLIER, {
          amount: 0,
          ublCiiTaxExemptionReasonCode: code,
        }),
      ).toBe('Z');
    }
  });

  test('a zero tax without a code is outside the scope', () => {
    expect(zatcaTaxCategoryCode(SAUDI_CUSTOMER, SAUDI_SUPPLIER, { amount: 0 })).toBe('O');
    expect(zatcaTaxCategoryCode(SAUDI_CUSTOMER, SAUDI_SUPPLIER, null)).toBe('O');
  });

  test('a foreign supplier uses the UBL/CII logic', () => {
    const german = { countryCode: 'DE' };
    expect(zatcaTaxCategoryCode(german, german, { amount: 19 })).toBe('S');
    expect(zatcaTaxCategoryCode(german, german, null)).toBe('E');
  });
});

describe('ZATCA tax exemption reason (zatca_ubl_mixin.py:337-370)', () => {
  test('the selection label loses its code prefix', () => {
    expect(
      zatcaTaxExemptionReason(SAUDI_CUSTOMER, SAUDI_SUPPLIER, {
        amount: 0,
        ublCiiTaxExemptionReasonCode: 'VATEX-SA-29',
      }),
    ).toEqual({
      taxExemptionReasonCode: 'VATEX-SA-29',
      taxExemptionReason: 'Financial services mentioned in Article 29 of the VAT Regulations.',
    });
  });

  test('a missing code defaults to VATEX-SA-OOS with its label', () => {
    expect(zatcaTaxExemptionReason(SAUDI_CUSTOMER, SAUDI_SUPPLIER, { amount: 0 })).toEqual({
      taxExemptionReasonCode: 'VATEX-SA-OOS',
      taxExemptionReason: 'Not subject to VAT.',
    });
  });

  test('OOS accepts a user-defined reason', () => {
    expect(
      zatcaTaxExemptionReason(SAUDI_CUSTOMER, SAUDI_SUPPLIER, {
        amount: 0,
        ublCiiTaxExemptionReasonCode: 'VATEX-SA-OOS',
        ublCiiTaxExemptionReason: 'Custom reason',
      }),
    ).toEqual({ taxExemptionReasonCode: 'VATEX-SA-OOS', taxExemptionReason: 'Custom reason' });
  });

  test('a taxed line has no exemption reason', () => {
    expect(zatcaTaxExemptionReason(SAUDI_CUSTOMER, SAUDI_SUPPLIER, { amount: 15 })).toEqual({
      taxExemptionReasonCode: null,
      taxExemptionReason: null,
    });
  });
});

describe('tax category nodes (zatca_ubl_mixin.py:211-219)', () => {
  const key = {
    taxCategoryCode: 'E',
    taxExemptionReasonCode: 'VATEX-SA-29',
    taxExemptionReason: 'Financial services',
    amount: 0,
    amountType: 'percent',
  };

  test('a grouping key becomes a category node', () => {
    expect(taxCategoryNode(key)).toEqual({
      code: 'E',
      percent: 0,
      exemptionReasonCode: 'VATEX-SA-29',
      exemptionReason: 'Financial services',
    });
  });

  test('null keys are skipped', () => {
    expect(classifiedTaxCategories([key, null])).toHaveLength(1);
    expect(classifiedTaxCategories([null])).toEqual([]);
  });
});

describe('exemption reason requirements (account_tax.py:21-41)', () => {
  test('the Saudi set includes Z and AE', () => {
    for (const code of ['AE', 'E', 'G', 'O', 'K', 'Z']) {
      expect(computeRequiresExemptionReasonForSa(code)).toBe(true);
    }
    expect(computeRequiresExemptionReasonForSa('S')).toBe(false);
    expect(computeRequiresExemptionReasonForSa(null)).toBe(false);
  });

  test('the reason is hidden for Z and E on Saudi taxes', () => {
    expect(showExemptionReason('SA', 'Z')).toBe(false);
    expect(showExemptionReason('SA', 'E')).toBe(false);
    expect(showExemptionReason('SA', 'S')).toBe(true);
    expect(showExemptionReason('DE', 'Z')).toBe(true);
  });
});
