import { describe, expect, test } from 'bun:test';

import {
  clearExemptionWhenNotRequired,
  computeRequiresExemptionReason,
  getTaxCategoryCode,
  getTaxExemptionReason,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py
// and account_tax.py.

const FR = { countryCode: 'FR' };
const GR_WITH_VAT = { countryCode: 'GR', hasVat: true };
const US = { countryCode: 'US' };

describe('getTaxCategoryCode (account_edi_common.py:306-364)', () => {
  test('no tax is exempt', () => {
    expect(getTaxCategoryCode(FR, FR, null)).toBe('E');
  });

  test('an explicit tax code wins', () => {
    expect(getTaxCategoryCode(FR, FR, { amount: 21, ublCiiTaxCategoryCode: 'O' })).toBe('O');
  });

  test('Spanish Canary and Ceuta zips select IGIC and IPSI', () => {
    expect(getTaxCategoryCode({ countryCode: 'ES', zip: '35001' }, FR, { amount: 21 })).toBe('L');
    expect(getTaxCategoryCode({ countryCode: 'ES', zip: '38001' }, FR, { amount: 21 })).toBe('L');
    expect(getTaxCategoryCode({ countryCode: 'ES', zip: '51001' }, FR, { amount: 21 })).toBe('M');
    expect(getTaxCategoryCode({ countryCode: 'ES', zip: '52001' }, FR, { amount: 21 })).toBe('M');
    expect(getTaxCategoryCode({ countryCode: 'ES', zip: '28001' }, FR, { amount: 21 })).toBe('S');
  });

  test('domestic taxes are exempt, reverse charge or standard', () => {
    expect(getTaxCategoryCode(FR, FR, { amount: 0 })).toBe('E');
    expect(getTaxCategoryCode(FR, FR, { amount: 20, hasNegativeFactor: true })).toBe('AE');
    expect(getTaxCategoryCode(FR, FR, { amount: 20 })).toBe('S');
  });

  test('EEA trade with a VAT supplier is intra-community or export', () => {
    expect(getTaxCategoryCode(FR, GR_WITH_VAT, { amount: 0 })).toBe('K');
    expect(getTaxCategoryCode(US, GR_WITH_VAT, { amount: 0 })).toBe('G');
    expect(getTaxCategoryCode(FR, GR_WITH_VAT, { amount: 20 })).toBe('S');
  });

  test('outside the EEA the rate decides', () => {
    expect(getTaxCategoryCode(US, US, { amount: 20 })).toBe('S');
    expect(getTaxCategoryCode(US, FR, { amount: 20 })).toBe('S');
    expect(getTaxCategoryCode(US, FR, { amount: 0 })).toBe('E');
  });
});

describe('getTaxExemptionReason (account_edi_common.py:366-408)', () => {
  test('an explicit code and reason win', () => {
    expect(
      getTaxExemptionReason({
        customer: FR,
        supplier: FR,
        tax: {
          ublCiiTaxExemptionReasonCode: 'VATEX-EU-AE',
          ublCiiTaxExemptionReason: 'Reverse charge',
        },
      }),
    ).toEqual({ taxExemptionReasonCode: 'VATEX-EU-AE', taxExemptionReason: 'Reverse charge' });
  });

  test('a code alone is mapped through the VATEX table', () => {
    expect(
      getTaxExemptionReason({
        customer: FR,
        supplier: FR,
        tax: { amount: 0, ublCiiTaxExemptionReasonCode: 'VATEX-EU-G' },
      }),
    ).toEqual({
      taxExemptionReasonCode: 'VATEX-EU-G',
      taxExemptionReason: 'Export outside the EU',
    });
  });

  test('an unknown code falls back to the generic reason only when required', () => {
    expect(
      getTaxExemptionReason({
        customer: FR,
        supplier: FR,
        tax: {
          amount: 0,
          ublCiiTaxExemptionReasonCode: 'UNKNOWN',
          ublCiiRequiresExemptionReason: true,
        },
      }),
    ).toEqual({ taxExemptionReasonCode: 'UNKNOWN', taxExemptionReason: 'Exempt from tax' });
    expect(
      getTaxExemptionReason({
        customer: FR,
        supplier: FR,
        tax: {
          amount: 0,
          ublCiiTaxExemptionReasonCode: 'UNKNOWN',
          ublCiiRequiresExemptionReason: false,
        },
      }),
    ).toEqual({ taxExemptionReasonCode: 'UNKNOWN', taxExemptionReason: null });
  });

  test('a Belgian co-contractant zero tax uses the note as reverse charge', () => {
    expect(
      getTaxExemptionReason({
        customer: { countryCode: 'BE' },
        supplier: { countryCode: 'BE' },
        tax: { amount: 0 },
        belgianCocontractantNote: 'Reverse charge note',
      }),
    ).toEqual({ taxExemptionReasonCode: 'VATEX-EU-AE', taxExemptionReason: 'Reverse charge note' });
  });

  test('the category gives the default reason for E, G and K', () => {
    expect(getTaxExemptionReason({ customer: FR, supplier: FR, tax: null })).toEqual({
      taxExemptionReasonCode: null,
      taxExemptionReason: 'Exempt from tax',
    });
    expect(
      getTaxExemptionReason({ customer: US, supplier: GR_WITH_VAT, tax: { amount: 0 } }),
    ).toEqual({
      taxExemptionReasonCode: 'VATEX-EU-G',
      taxExemptionReason: 'Export outside the EU',
    });
    expect(
      getTaxExemptionReason({ customer: FR, supplier: GR_WITH_VAT, tax: { amount: 0 } }),
    ).toEqual({
      taxExemptionReasonCode: 'VATEX-EU-IC',
      taxExemptionReason: 'Intra-Community supply',
    });
  });
});

describe('exemption reason requirement (account_tax.py:133-143)', () => {
  test('AE, E, G, O and K require a reason', () => {
    for (const code of ['AE', 'E', 'G', 'O', 'K']) {
      expect(computeRequiresExemptionReason(code)).toBe(true);
    }
    for (const code of ['S', 'Z', 'L', 'M', 'B', null]) {
      expect(computeRequiresExemptionReason(code)).toBe(false);
    }
  });

  test('the onchange clears both exemption fields when not required', () => {
    expect(clearExemptionWhenNotRequired({ ublCiiTaxCategoryCode: 'S' })).toEqual({
      ublCiiTaxExemptionReason: false,
      ublCiiTaxExemptionReasonCode: false,
    });
    expect(clearExemptionWhenNotRequired({ ublCiiTaxCategoryCode: 'E' })).toEqual({});
  });
});
