import { describe, expect, test } from 'bun:test';

import {
  HR_ACCOUNTS,
  HR_TAXES,
  HR_TAX_GROUPS,
  HrLoadError,
  hrChartTemplateDefaults,
} from '@odoo/addon-l10n-hr';

function caught(run: () => unknown): HrLoadError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(HrLoadError);
    return error as HrLoadError;
  }
  throw new Error('expected HrLoadError');
}

describe('hrChartTemplateDefaults (template_hr.py)', () => {
  test('code_digits is 6 and only company defaults exist', () => {
    const defaults = hrChartTemplateDefaults();
    expect(defaults.codeDigits).toBe('6');
    expect(Object.keys(defaults)).toEqual(['codeDigits', 'company']);
    expect(Object.keys(defaults.company)).toHaveLength(13);
  });

  test('literal prefixes and country default', () => {
    const company = hrChartTemplateDefaults().company;
    expect(company.bankAccountCodePrefix).toEqual({ kind: 'literal', value: '100' });
    expect(company.cashAccountCodePrefix).toEqual({ kind: 'literal', value: '102' });
    expect(company.transferAccountCodePrefix).toEqual({ kind: 'literal', value: '1009' });
    expect(company.accountFiscalCountryId).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.hr',
    });
  });

  test('every account and tax reference is the Odoo xmlid', () => {
    const company = hrChartTemplateDefaults().company;
    const expected: Record<string, string> = {
      accountDefaultPosReceivableAccountId: 'hr_120100',
      incomeCurrencyExchangeAccountId: 'hr_772000',
      expenseCurrencyExchangeAccountId: 'hr_475000',
      accountSaleTaxId: 'VAT_S_IN_ROC_25',
      accountPurchaseTaxId: 'VAT_P_IN_ROC_25',
      expenseAccountId: 'hr_400000',
      incomeAccountId: 'hr_750000',
      receivableAccountId: 'hr_120000',
      payableAccountId: 'hr_220000',
    };
    for (const [field, xmlid] of Object.entries(expected)) {
      const value = company[field];
      expect(value?.kind).toBe('ref');
      if (value?.kind === 'ref') {
        expect(value.xmlid).toBe(xmlid);
        expect(value.model).toBe(xmlid.startsWith('VAT_') ? 'account.tax' : 'account.account');
      }
    }
  });

  test('a missing account target fails closed', () => {
    const error = caught(() =>
      hrChartTemplateDefaults(HR_ACCOUNTS.filter((account) => account.xmlid !== 'hr_120000')),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('receivableAccountId');
    expect(error.message).toContain('hr_120000');
  });

  test('a missing tax target fails closed', () => {
    const error = caught(() =>
      hrChartTemplateDefaults(
        HR_ACCOUNTS,
        HR_TAXES.filter((tax) => tax.xmlid !== 'VAT_P_IN_ROC_25'),
      ),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('accountPurchaseTaxId');
  });

  test('an empty tax-group list loses the only base.hr evidence', () => {
    const error = caught(() => hrChartTemplateDefaults(HR_ACCOUNTS, HR_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('accountFiscalCountryId');
    expect(HR_TAX_GROUPS).toHaveLength(4);
  });
});
