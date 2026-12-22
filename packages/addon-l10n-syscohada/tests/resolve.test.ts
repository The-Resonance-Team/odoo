import { describe, expect, test } from 'bun:test';

import {
  SYSCOHADA_ACCOUNTS,
  resolveCompanyDefaults,
  syscohadaTemplateDefaults,
} from '@odoo/addon-l10n-syscohada';

describe('resolveCompanyDefaults', () => {
  test('keeps source order and splits literals from account references', () => {
    const resolved = resolveCompanyDefaults(syscohadaTemplateDefaults(), SYSCOHADA_ACCOUNTS);
    expect(resolved.map((row) => row.field)).toEqual([
      'bankAccountCodePrefix',
      'cashAccountCodePrefix',
      'transferAccountCodePrefix',
      'accountDefaultPosReceivableAccountId',
      'incomeCurrencyExchangeAccountId',
      'expenseCurrencyExchangeAccountId',
      'accountJournalEarlyPayDiscountLossAccountId',
      'accountJournalEarlyPayDiscountGainAccountId',
      'expenseAccountId',
      'incomeAccountId',
      'receivableAccountId',
      'payableAccountId',
    ]);
    expect(resolved[0]).toEqual({ field: 'bankAccountCodePrefix', kind: 'literal', value: '521' });
    const payable = resolved.find((row) => row.field === 'payableAccountId');
    expect(payable?.kind).toBe('account');
    if (payable?.kind === 'account') {
      expect(payable.xmlid).toBe('pcg_4011');
      expect(payable.account.code).toBe('4011');
      expect(payable.account.name.en_US).toBe('Suppliers');
    }
  });

  test('reports an unresolvable reference instead of throwing', () => {
    const withoutCustomers = SYSCOHADA_ACCOUNTS.filter((row) => row.xmlid !== 'pcg_4111');
    const defaults = syscohadaTemplateDefaults(SYSCOHADA_ACCOUNTS);
    const resolved = resolveCompanyDefaults(defaults, withoutCustomers);
    expect(resolved.find((row) => row.field === 'receivableAccountId')).toEqual({
      field: 'receivableAccountId',
      kind: 'unresolved',
      model: 'account.account',
      xmlid: 'pcg_4111',
    });
  });
});
