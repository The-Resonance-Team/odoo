import { describe, expect, test } from 'bun:test';

import {
  KUNA_ACCOUNTS,
  KUNA_TAX_GROUPS,
  KunaLoadError,
  kunaAccountCode,
  kunaChartTemplateDefaults,
} from '@odoo/addon-l10n-hr-kuna';

function caught(run: () => unknown): KunaLoadError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(KunaLoadError);
    return error as KunaLoadError;
  }
  throw new Error('expected KunaLoadError');
}

describe('kunaChartTemplateDefaults (template_hr_kuna.py)', () => {
  test('name, code_digits and the eleven company defaults', () => {
    const defaults = kunaChartTemplateDefaults();
    expect(defaults.name).toBe('RRIF-ov računski plan za poduzetnike');
    expect(defaults.codeDigits).toBe('6');
    expect(Object.keys(defaults)).toEqual(['name', 'codeDigits', 'company']);
    expect(Object.keys(defaults.company)).toHaveLength(11);
  });

  test('literal prefixes and country default', () => {
    const company = kunaChartTemplateDefaults().company;
    expect(company.bankAccountCodePrefix).toEqual({ kind: 'literal', value: '101' });
    expect(company.cashAccountCodePrefix).toEqual({ kind: 'literal', value: '102' });
    expect(company.transferAccountCodePrefix).toEqual({ kind: 'literal', value: '1009' });
    expect(company.accountFiscalCountryId).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.hr',
    });
  });

  test('every account reference is the Odoo xmlid', () => {
    const company = kunaChartTemplateDefaults().company;
    const expected: Record<string, string> = {
      accountDefaultPosReceivableAccountId: 'kp_rrif1213',
      incomeCurrencyExchangeAccountId: 'kp_rrif1050',
      expenseCurrencyExchangeAccountId: 'kp_rrif4754',
      expenseAccountId: 'kp_rrif4199',
      incomeAccountId: 'kp_rrif7500',
      receivableAccountId: 'kp_rrif1200',
      payableAccountId: 'kp_rrif2200',
    };
    for (const [field, xmlid] of Object.entries(expected)) {
      const value = company[field];
      expect(value?.kind).toBe('ref');
      if (value?.kind === 'ref') {
        expect(value.xmlid).toBe(xmlid);
        expect(value.model).toBe('account.account');
      }
    }
  });

  test('a missing account target fails closed', () => {
    const error = caught(() =>
      kunaChartTemplateDefaults(KUNA_ACCOUNTS.filter((account) => account.xmlid !== 'kp_rrif1200')),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('receivableAccountId');
    expect(error.message).toContain('kp_rrif1200');
  });

  test('an empty tax-group list loses the only base.hr evidence', () => {
    const error = caught(() => kunaChartTemplateDefaults(KUNA_ACCOUNTS, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('accountFiscalCountryId');
    expect(KUNA_TAX_GROUPS).toHaveLength(5);
  });
});

describe('kunaAccountCode (chart_template.py code_digits normalization)', () => {
  test('left-aligns and pads with zeros to six digits', () => {
    expect(kunaAccountCode('1050')).toBe('105000');
    expect(kunaAccountCode('14000')).toBe('140000');
    expect(kunaAccountCode('0000')).toBe('000000');
    expect(kunaAccountCode('01200')).toBe('012000');
  });

  test('leaves an already wide code unchanged', () => {
    expect(kunaAccountCode('123456')).toBe('123456');
    expect(kunaAccountCode('1234567')).toBe('1234567');
  });

  test('honours an explicit width', () => {
    expect(kunaAccountCode('1050', '4')).toBe('1050');
    expect(kunaAccountCode('1050', '8')).toBe('10500000');
  });
});
