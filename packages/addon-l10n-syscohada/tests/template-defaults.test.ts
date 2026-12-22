import { describe, expect, test } from 'bun:test';

import {
  SYSCOHADA_ACCOUNTS,
  SYSCEBNL_ACCOUNTS,
  SyscohadaDataError,
  syscebnlTemplateDefaults,
  syscohadaTemplateDefaults,
  type TemplateDefaultValue,
} from '@odoo/addon-l10n-syscohada';

const literal = (value: string): TemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): TemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});

const thrown = (run: () => unknown): SyscohadaDataError => {
  try {
    run();
  } catch (error) {
    return error as SyscohadaDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('syscohadaTemplateDefaults (template_syscohada.py:8-32)', () => {
  test('pins the template name, code digits and every company default', () => {
    expect(syscohadaTemplateDefaults()).toEqual({
      name: 'SYSCOHADA - Revised',
      codeDigits: '6',
      company: {
        bankAccountCodePrefix: literal('521'),
        cashAccountCodePrefix: literal('571'),
        transferAccountCodePrefix: literal('585'),
        accountDefaultPosReceivableAccountId: account('pcg_4113'),
        incomeCurrencyExchangeAccountId: account('pcg_776'),
        expenseCurrencyExchangeAccountId: account('pcg_676'),
        accountJournalEarlyPayDiscountLossAccountId: account('pcg_6019'),
        accountJournalEarlyPayDiscountGainAccountId: account('pcg_7019'),
        expenseAccountId: account('pcg_6011'),
        incomeAccountId: account('pcg_7011'),
        receivableAccountId: account('pcg_4111'),
        payableAccountId: account('pcg_4011'),
      },
    });
  });

  test('a referenced account missing from the chart fails closed', () => {
    const withoutPayable = SYSCOHADA_ACCOUNTS.filter((row) => row.xmlid !== 'pcg_4011');
    const error = thrown(() => syscohadaTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(SyscohadaDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('syscohada.company.payableAccountId');
    expect(error.message).toContain('account.account pcg_4011');
  });
});

describe('syscebnlTemplateDefaults (template_syscebnl.py:9-35)', () => {
  test('pins the template name, code digits and every company default', () => {
    expect(syscebnlTemplateDefaults()).toEqual({
      name: 'SYSCEBNL',
      codeDigits: '6',
      company: {
        bankAccountCodePrefix: literal('521'),
        cashAccountCodePrefix: literal('571'),
        transferAccountCodePrefix: literal('585'),
        accountDefaultPosReceivableAccountId: account('syscebnl_412'),
        incomeCurrencyExchangeAccountId: account('syscebnl_776'),
        expenseCurrencyExchangeAccountId: account('syscebnl_676'),
        accountJournalEarlyPayDiscountLossAccountId: account('syscebnl_601'),
        accountJournalEarlyPayDiscountGainAccountId: account('syscebnl_773'),
        defaultCashDifferenceExpenseAccountId: account('syscebnl_658'),
        defaultCashDifferenceIncomeAccountId: account('syscebnl_758'),
        expenseAccountId: account('syscebnl_601'),
        incomeAccountId: account('syscebnl_7051'),
        receivableAccountId: account('syscebnl_409'),
        payableAccountId: account('syscebnl_419'),
      },
    });
  });

  test('a referenced account missing from the chart fails closed', () => {
    const withoutReceivable = SYSCEBNL_ACCOUNTS.filter((row) => row.xmlid !== 'syscebnl_409');
    const error = thrown(() => syscebnlTemplateDefaults(withoutReceivable));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('syscebnl.company.receivableAccountId');
    expect(error.message).toContain('account.account syscebnl_409');
  });
});
