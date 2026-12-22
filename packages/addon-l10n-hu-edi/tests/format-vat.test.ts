import { describe, expect, test } from 'bun:test';

import {
  HU_ANNULMENT_CODES,
  HU_BANK_ACCOUNT_RE,
  HU_NAV_PAYMENT_MODES,
  HU_NAV_TAX_TYPES,
  HU_NAV_UOM_CODES,
  HU_VAT_RE,
  formatBankAccountNumber,
  formatBool,
  formatTimestamp,
  groupByConsecutive,
  huCompanyFromVat,
  huTaxReason,
  huViesVatNumber,
  normalizeAccountNumber,
  parseTaxNumber,
  partnerVatData,
  pythonFloatStr,
  vatNumberParts,
} from '@odoo/addon-l10n-hu-edi';

// Ported from odoo-old/addons/l10n_hu_edi (Odoo 20). Expected values are
// transcribed from the Odoo source or its tests.

describe('format helpers', () => {
  test('format_bool (l10n_hu_edi_connection.py:31-32)', () => {
    expect(formatBool(true)).toBe('true');
    expect(formatBool(false)).toBe('false');
    expect(formatBool(undefined)).toBe('false');
    expect(formatBool('')).toBe('false');
  });

  test('format_timestamp (l10n_hu_edi_connection.py:35-36)', () => {
    expect(formatTimestamp(new Date('2024-01-25T15:28:53.987654Z'))).toBe(
      '2024-01-25T15:28:53.987Z',
    );
  });

  test('python float rendering for QWeb t-out', () => {
    expect(pythonFloatStr(1)).toBe('1.0');
    expect(pythonFloatStr(2)).toBe('2.0');
    expect(pythonFloatStr(1.5)).toBe('1.5');
    expect(pythonFloatStr(-0)).toBe('-0.0');
  });

  test('groupby groups consecutive keys only', () => {
    const groups = groupByConsecutive([27, 27, 18, 27], (value) => value);
    expect(groups.map(([key, items]) => [key, items.length])).toEqual([
      [27, 2],
      [18, 1],
      [27, 1],
    ]);
  });
});

describe('VAT helpers', () => {
  test('Hungarian VAT and bank account fullmatch patterns (account_move.py:326-327)', () => {
    expect(HU_VAT_RE.test('27725414-2-13')).toBe(true);
    expect(HU_VAT_RE.test('HU27725414-2-13')).toBe(true);
    expect(HU_VAT_RE.test('27725414-6-13')).toBe(false);
    expect(HU_VAT_RE.test('2772541-2-13')).toBe(false);
    expect(HU_BANK_ACCOUNT_RE.test('12345678-12345678')).toBe(true);
    expect(HU_BANK_ACCOUNT_RE.test('12345678-12345678-12345678')).toBe(true);
    expect(HU_BANK_ACCOUNT_RE.test('HU42117730161111101800000000')).toBe(true);
    expect(HU_BANK_ACCOUNT_RE.test('HU7357735773')).toBe(false);
    expect(HU_BANK_ACCOUNT_RE.test('HU735')).toBe(false);
  });

  test('tax number split of the NAV template', () => {
    expect(vatNumberParts('27725414-2-13')).toEqual({
      taxpayerId: '27725414',
      vatCode: '2',
      countyCode: '13',
    });
    expect(vatNumberParts('14933477213')).toEqual({
      taxpayerId: '14933477',
      vatCode: '2',
      countyCode: '13',
    });
    expect(vatNumberParts('HU12345678')).toEqual({
      taxpayerId: 'HU123456',
      vatCode: '7',
      countyCode: '8',
    });
    expect(vatNumberParts('12345678')).toEqual({
      taxpayerId: '12345678',
      vatCode: '',
      countyCode: '',
    });
    expect(vatNumberParts(null)).toBeNull();
  });

  test('parse_vat joins the non-empty parts (account_move.py:1170-1180)', () => {
    expect(parseTaxNumber({ taxpayerId: '27725414', vatCode: '2', countyCode: '13' })).toBe(
      '27725414-2-13',
    );
    expect(parseTaxNumber({ taxpayerId: '27725414', vatCode: '', countyCode: '' })).toBe(
      '27725414',
    );
  });

  test('get_vat_data (account_move.py:825-834)', () => {
    expect(partnerVatData({ countryCode: 'HU', vat: '14933477-2-13' })).toEqual({
      tax_number: '14933477-2-13',
    });
    expect(
      partnerVatData({ countryCode: 'HU', vat: '14933477-2-13', groupVat: '17781774-5-44' }),
    ).toEqual({
      tax_number: '17781774-5-44',
      group_member_tax_number: '14933477-2-13',
    });
    expect(partnerVatData({ countryCode: 'DE', vat: 'DE123' })).toEqual({
      third_state_tax_id: 'DE123',
    });
    expect(partnerVatData({ countryCode: 'DE', vat: 'DE123' }, { euCountryCodes: ['DE'] })).toEqual(
      {
        community_vat_number: 'DE123',
      },
    );
    expect(
      partnerVatData({ countryCode: 'DE', vat: 'DE123' }, { forceVat: '27654321-0-00' }),
    ).toEqual({
      tax_number: '27654321-0-00',
    });
  });

  test('Hungarian is_company branch (res_partner.py:16-38)', () => {
    expect(huCompanyFromVat({ countryCode: 'DE', vat: 'DE123' })).toBeUndefined();
    expect(
      huCompanyFromVat({ countryCode: 'HU', isCommercialPartner: true, vat: '14933477-2-13' }),
    ).toBe(true);
    expect(
      huCompanyFromVat({ countryCode: 'HU', isCommercialPartner: true, vat: 'HU14933477' }),
    ).toBe(true);
    expect(
      huCompanyFromVat({ countryCode: 'HU', isCommercialPartner: true, vat: 'HU1493347' }),
    ).toBe(false);
    expect(
      huCompanyFromVat({ countryCode: 'HU', isCommercialPartner: true, vat: '12345678-2-43' }),
    ).toBe(true);
    expect(
      huCompanyFromVat({ countryCode: 'HU', isCommercialPartner: true, vat: '1234567-2-43' }),
    ).toBe(false);
    expect(
      huCompanyFromVat({ countryCode: 'HU', isCommercialPartner: false, vat: '12345678-2-43' }),
    ).toBe(false);
    expect(huCompanyFromVat({ countryCode: 'HU', isCommercialPartner: true, vat: null })).toBe(
      false,
    );
  });

  test('_run_vies_test converts the domestic form (res_partner.py:46-50)', () => {
    expect(huViesVatNumber('12345678-2-43', 'HU')).toBe('HU12345678');
    expect(huViesVatNumber('HU12345678', 'HU')).toBe('HU12345678');
    expect(huViesVatNumber('DE123', 'DE')).toBe('DE123');
    expect(huViesVatNumber('12345678-2-43', null)).toBe('12345678-2-43');
  });

  test('bank account normalization (account_move.py:836-841)', () => {
    expect(normalizeAccountNumber('HU55 1070-0024 7733')).toBe('HU55107000247733');
    expect(formatBankAccountNumber({ accountType: 'iban', accountNumber: 'HU73 5773 5773' })).toBe(
      'HU7357735773',
    );
    expect(formatBankAccountNumber({ accountType: 'other', accountNumber: '1234-5678' })).toBe(
      '1234-5678',
    );
    expect(formatBankAccountNumber(null)).toBeUndefined();
  });

  test('NAV vocabularies keep their Odoo order', () => {
    expect(HU_NAV_TAX_TYPES).toHaveLength(20);
    expect(HU_NAV_TAX_TYPES[0]?.value).toBe('VAT');
    expect(HU_NAV_TAX_TYPES.at(-1)?.value).toBe('NO_VAT');
    expect(HU_NAV_UOM_CODES[0]).toBe('PIECE');
    expect(HU_NAV_UOM_CODES).toHaveLength(15);
    expect(HU_NAV_PAYMENT_MODES).toEqual(['TRANSFER', 'CASH', 'CARD', 'VOUCHER', 'OTHER']);
    expect(HU_ANNULMENT_CODES).toEqual([
      'ERRATIC_DATA',
      'ERRATIC_INVOICE_NUMBER',
      'ERRATIC_INVOICE_ISSUE_DATE',
    ]);
  });

  test('tax reason defaults (account_tax.py:32-44,63-66)', () => {
    expect(huTaxReason('AAM')).toBe('AAM Tax exempt');
    expect(huTaxReason('VAT')).toBe('');
    expect(huTaxReason(null)).toBe('');
  });
});
