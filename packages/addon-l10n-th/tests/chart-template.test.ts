import { describe, expect, test } from 'bun:test';

import {
  TH_CODE_DIGITS,
  TH_TAXES,
  TH_COMPANY_DEFAULTS,
  TH_SEQUENCES,
  resolveThCompanyDefaults,
  thFiscalPositionTaxLinks,
  thMissingClosureAccounts,
  thTaxAccountClosure,
  thTaxMapForFiscalPosition,
} from '../index';

const refs = {
  countryIdByCode: new Map<string, unknown>([['TH', 221]]),
  accountIdByXmlid: new Map<string, unknown>([
    ['l10n_th_account_112101', 101],
    ['l10n_th_account_421300', 102],
    ['l10n_th_account_621200', 103],
    ['l10n_th_account_111201', 104],
    ['l10n_th_account_411400', 105],
    ['l10n_th_account_421500', 106],
    ['l10n_th_account_421600', 107],
    ['l10n_th_account_622200', 108],
    ['l10n_th_account_111202', 109],
    ['l10n_th_account_212400', 110],
    ['l10n_th_account_511100', 111],
    ['l10n_th_account_411100', 112],
    ['l10n_th_account_112100', 113],
    ['l10n_th_account_212100', 114],
    ['l10n_th_account_113100', 115],
  ]),
  taxIdByXmlid: new Map<string, unknown>([
    ['tax_output_vat', 201],
    ['tax_input_vat', 202],
  ]),
};

describe('TH chart template defaults', () => {
  test('code digits and the two tax invoice sequences', () => {
    expect(TH_CODE_DIGITS).toBe('6');
    expect(TH_SEQUENCES.map((sequence) => sequence.code)).toEqual([
      'l10n_th.tax.invoice.tax_invoice_number',
      'l10n_th.tax.invoice.receipt_tax_invoice_number',
    ]);
    expect(TH_SEQUENCES[0]).toMatchObject({
      prefix: 'TINV/%(year)s/',
      padding: 5,
      useDateRange: true,
      implementation: 'no_gap',
    });
    expect(TH_SEQUENCES[1]?.prefix).toBe('RCT/%(year)s/');
  });

  test('every default field is declared once and resolves in source order', () => {
    const fields = TH_COMPANY_DEFAULTS.map((entry) => entry.field);
    expect(new Set(fields).size).toBe(fields.length);
    expect(fields).toHaveLength(22);

    const resolved = resolveThCompanyDefaults(refs);
    expect(resolved.unresolved).toEqual([]);
    expect(resolved.values['account_fiscal_country_id']).toBe(221);
    expect(resolved.values['account_sale_tax_id']).toBe(201);
    expect(resolved.values['account_purchase_tax_id']).toBe(202);
    expect(resolved.values['receivable_account_id']).toBe(113);
    expect(resolved.values['bank_account_code_prefix']).toBe('11120');
    expect(resolved.values['transfer_account_code_prefix']).toBe('l10n_th_account_11120');
    expect(resolved.values['tax_exigibility']).toBe(true);
    expect(Object.keys(resolved.values)).toHaveLength(22);
  });

  test('an unresolved reference drops the field and is reported', () => {
    const resolved = resolveThCompanyDefaults({
      ...refs,
      taxIdByXmlid: new Map([['tax_output_vat', 201]]),
    });
    expect(resolved.unresolved).toEqual(['account_purchase_tax_id:account.tax:tax_input_vat']);
    expect('account_purchase_tax_id' in resolved.values).toBe(false);
    expect(resolved.values['account_sale_tax_id']).toBe(201);
  });
});

describe('TH tax data resolutions', () => {
  test('the tax account closure covers repartition and cash-basis accounts', () => {
    const closure = thTaxAccountClosure();
    expect(new Set(closure).size).toBe(closure.length);
    expect(closure).toContain('l10n_th_account_114200');
    expect(closure).toContain('l10n_th_account_213200');
    expect(closure).toContain('l10n_th_account_114100');
    expect(thMissingClosureAccounts()).toEqual([]);
  });

  test('a fiscal position maps the individual WHT tax to the company one', () => {
    const expectedLinks = TH_TAXES.reduce(
      (n, tax) => n + tax.fiscalPositionXmlids.length * tax.originalTaxXmlids.length,
      0,
    );
    expect(expectedLinks).toBeGreaterThan(0);
    expect(thFiscalPositionTaxLinks()).toHaveLength(expectedLinks);
    const map = thTaxMapForFiscalPosition('l10n_th_fiscal_position_template_1');
    expect(map.get('tax_wht_pers_3')).toEqual(['tax_wht_co_3']);
    expect(map.get('tax_wht_pers_5')).toEqual(['tax_wht_co_5']);
    expect(thTaxMapForFiscalPosition('l10n_th_fiscal_position_template_3').size).toBeGreaterThan(0);
  });
});
