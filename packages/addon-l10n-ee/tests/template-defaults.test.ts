import { describe, expect, test } from 'bun:test';

import { EE_ACCOUNTS, EE_TAXES, EeError, eeChartTemplateDefaults } from '@odoo/addon-l10n-ee';

const defaults = eeChartTemplateDefaults();

describe('EE chart-template defaults (template_ee.py:9-50)', () => {
  test('code_digits is 6', () => {
    expect(defaults.codeDigits).toBe('6');
  });

  test('company defaults keep the EE prefixes and account refs', () => {
    expect(defaults.company.bankAccountCodePrefix).toEqual({ kind: 'literal', value: '1001' });
    expect(defaults.company.cashAccountCodePrefix).toEqual({ kind: 'literal', value: '1000' });
    expect(defaults.company.transferAccountCodePrefix).toEqual({ kind: 'literal', value: '1008' });
    expect(defaults.company.accountFiscalCountryId).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.ee',
    });
    expect(defaults.company.accountSaleTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'l10n_ee_vat_out_24_g',
    });
    expect(defaults.company.accountPurchaseTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'l10n_ee_vat_in_24_g',
    });
    expect(Object.keys(defaults.company)).toHaveLength(19);
  });

  test('the rounding-difference accounts live on the CompanyL10nEe sidecar', () => {
    expect(defaults.companyL10nEe).toEqual({
      l10nEeRoundingDifferenceLossAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_ee_6851',
      },
      l10nEeRoundingDifferenceProfitAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_ee_431',
      },
    });
  });

  test('account defaults for l10n_ee_1030 point at stock accounts', () => {
    expect(defaults.accounts.l10n_ee_1030).toEqual({
      accountStockExpenseId: { kind: 'ref', model: 'account.account', xmlid: 'l10n_ee_51' },
      accountStockVariationId: { kind: 'ref', model: 'account.account', xmlid: 'l10n_ee_6810' },
    });
  });

  test('fail-closed: a bundle missing a target throws a typed error', () => {
    const withoutPos = EE_ACCOUNTS.filter((a) => a.xmlid !== 'l10n_ee_10201');
    try {
      eeChartTemplateDefaults(withoutPos);
      throw new Error('expected a throw');
    } catch (error) {
      expect(error).toBeInstanceOf(EeError);
      expect((error as EeError).code).toBe('unknown_template_default_target');
      expect((error as EeError).message).toContain('l10n_ee_10201');
    }
    try {
      eeChartTemplateDefaults(
        EE_ACCOUNTS,
        EE_TAXES.filter((t) => t.xmlid !== 'l10n_ee_vat_in_24_g'),
      );
      throw new Error('expected a throw');
    } catch (error) {
      expect((error as EeError).code).toBe('unknown_template_default_target');
    }
  });
});
