import { describe, expect, test } from 'bun:test';

import {
  EU_ACCOUNT_MAP,
  EU_FIELD_MAP,
  countrySpecificTaxFields,
  ossAccountCode,
  ossAccountName,
  ossAccountValues,
  ossTaxAccountXmlId,
} from '../index';

// Odoo sources: eu_account_map.py:12-15, eu_field_map.py:4-22,
// res_company.py:160-199 and :242-253.
describe('EU_ACCOUNT_MAP', () => {
  test('maps the two German charts to their VAT payable account', () => {
    expect(EU_ACCOUNT_MAP).toEqual({ de_skr03: '1767', de_skr04: '3817' });
    expect(ossAccountCode('de_skr03')).toBe('1767');
    expect(ossAccountCode('de_skr04')).toBe('3817');
  });

  test('has no code for other or missing charts', () => {
    expect(ossAccountCode('be_comp')).toBeUndefined();
    expect(ossAccountCode(null)).toBeUndefined();
    expect(ossAccountCode(undefined)).toBeUndefined();
  });
});

describe('OSS account values', () => {
  test('the xml id is the company-scoped l10n_eu_oss ref', () => {
    expect(ossTaxAccountXmlId(42)).toBe('l10n_eu_oss.oss_tax_account_company_42');
  });

  test('a created account is named after the sales tax account', () => {
    expect(ossAccountName('VAT 20%')).toBe('VAT 20% OSS');
  });

  test('the fallback links the company and copies the tags', () => {
    expect(
      ossAccountValues({
        salesTaxAccountName: 'VAT 20%',
        code: '251000',
        accountType: 'liability_current',
        companyId: 7,
        tagIds: [3, 4],
      }),
    ).toEqual({
      name: 'VAT 20% OSS',
      code: '251000',
      accountType: 'liability_current',
      companyIds: [7],
      tagIds: [3, 4],
    });
  });

  test('the tag list is copied, not shared', () => {
    const tagIds = [3];
    const values = ossAccountValues({
      salesTaxAccountName: 'VAT 20%',
      code: '251000',
      accountType: 'liability_current',
      companyId: 7,
      tagIds,
    });
    expect(values.tagIds).not.toBe(tagIds);
    expect(values.tagIds).toEqual([3]);
  });
});

describe('EU_FIELD_MAP', () => {
  test('all four Spanish charts set the same three l10n_es fields', () => {
    expect(Object.keys(EU_FIELD_MAP)).toHaveLength(4);
    for (const chart of ['es_assec', 'es_common', 'es_full', 'es_pymes']) {
      expect(EU_FIELD_MAP[chart]).toEqual({
        l10n_es_type: 'no_sujeto_loc',
        l10n_es_applicability: '01',
        l10n_es_regime_code: '17',
      });
    }
  });
});

describe('countrySpecificTaxFields', () => {
  test('keeps fields that exist on account.tax, in EU_FIELD_MAP order', () => {
    expect(countrySpecificTaxFields('es_common', ['l10n_es_regime_code', 'l10n_es_type'])).toEqual({
      l10n_es_type: 'no_sujeto_loc',
      l10n_es_regime_code: '17',
    });
  });

  test('drops fields the model does not have', () => {
    expect(countrySpecificTaxFields('es_common', [])).toEqual({});
  });

  test('returns nothing for an unknown or missing chart', () => {
    expect(countrySpecificTaxFields('be_comp', ['l10n_es_type'])).toEqual({});
    expect(countrySpecificTaxFields(null, ['l10n_es_type'])).toEqual({});
  });
});
