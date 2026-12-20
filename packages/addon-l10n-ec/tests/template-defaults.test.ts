import { describe, expect, test } from 'bun:test';

import {
  EcUserError,
  ecAccountParentXmlid,
  ecChartTemplateDefaults,
  ecStockLocationValuation,
  type EcTemplateDefaultValue,
} from '@odoo/addon-l10n-ec';

const ref = (
  model: 'account.account' | 'account.tax' | 'res.country',
  xmlid: string,
): EcTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});
const literal = (value: string | boolean): EcTemplateDefaultValue => ({ kind: 'literal', value });

describe('chart template defaults (template_ec.py)', () => {
  const defaults = ecChartTemplateDefaults();

  test('code_digits is 4 (template_ec.py:10-13)', () => {
    expect(defaults.codeDigits).toBe('4');
  });

  test('company defaults carry every key of _get_ec_res_company', () => {
    expect(Object.keys(defaults.company)).toHaveLength(24);
    expect(defaults.company.accountFiscalCountryId).toEqual(ref('res.country', 'base.ec'));
    expect(defaults.company.accountSaleTaxId).toEqual(ref('account.tax', 'tax_vat_15_411_goods'));
    expect(defaults.company.accountPurchaseTaxId).toEqual(
      ref('account.tax', 'tax_vat_15_510_sup_01'),
    );
    expect(defaults.company.receivableAccountId).toEqual(ref('account.account', 'ec1102050101'));
    expect(defaults.company.payableAccountId).toEqual(ref('account.account', 'ec210301'));
    expect(defaults.company.taxCalculationRoundingMethod).toEqual(literal('round_per_line'));
    expect(defaults.company.bankAccountCodePrefix).toEqual(literal('11010201'));
  });

  test('journals: the sale journal gets the EC emission data, purchase its account', () => {
    expect(Object.keys(defaults.journals)).toEqual(['sale', 'purchase']);
    expect(defaults.journals.sale?.name).toEqual({
      kind: 'text',
      value: { en_US: '001-001 Facturas de cliente' },
    });
    expect(defaults.journals.sale?.l10nEcEntity).toEqual(literal('001'));
    expect(defaults.journals.sale?.l10nEcEmission).toEqual(literal('001'));
    expect(defaults.journals.sale?.l10nEcEmissionAddressId).toEqual({ kind: 'company_partner' });
    expect(defaults.journals.purchase?.defaultAccountId).toEqual(
      ref('account.account', 'ec510102'),
    );
  });

  test('accounts: depreciation and stock accounts point at the EC chart', () => {
    expect(Object.keys(defaults.accounts)).toHaveLength(10);
    expect(defaults.accounts.ec110306).toEqual({
      accountStockExpenseId: ref('account.account', 'ec510106'),
      accountStockVariationId: ref('account.account', 'ec110310'),
    });
    expect(defaults.accounts.ec120102).toEqual({
      assetDepreciationAccountId: ref('account.account', 'ec12011201'),
      assetExpenseAccountId: ref('account.account', 'ec51040101'),
    });
  });

  test('fails closed when a referenced target is not in the bundle', () => {
    expect(() => ecChartTemplateDefaults([], [], [])).toThrow(EcUserError);
  });
});

describe('account parent xmlid (template_ec.py:15-23)', () => {
  test('maps the two EC prefixes', () => {
    expect(ecAccountParentXmlid('11010201', 'ec')).toBe('ec110102');
    expect(ecAccountParentXmlid('1101030', 'ec')).toBe('ec110103');
    expect(ecAccountParentXmlid('11010202', 'ec')).toBeNull();
  });

  test('other templates keep their own mapping', () => {
    expect(ecAccountParentXmlid('11010201', 'vn')).toBeNull();
  });
});

describe('stock location valuation (template_ec.py:89-100)', () => {
  test('maps inventory and production locations only', () => {
    const valuation = ecStockLocationValuation([
      { id: 1, usage: 'inventory' },
      { id: 2, usage: 'production' },
      { id: 3, usage: 'internal' },
    ]);
    expect(valuation.get(1)).toBe('ec510112');
    expect(valuation.get(2)).toBe('ec110302');
    expect(valuation.has(3)).toBe(false);
    expect(valuation.size).toBe(2);
  });
});
