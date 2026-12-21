import { describe, expect, test } from 'bun:test';

import {
  IQ_ACCOUNTS,
  IQ_TAX_GROUPS,
  IqLocalizationError,
  iqChartTemplateDefaults,
  type IqTemplateDefaultValue,
} from '@odoo/addon-l10n-iq';

const literal = (value: string | boolean): IqTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): IqTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): IqTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): IqLocalizationError => {
  try {
    run();
  } catch (error) {
    return error as IqLocalizationError;
  }
  throw new Error('expected the mapping to throw');
};

describe('iqChartTemplateDefaults (l10n_iq template_iq.py)', () => {
  test('pins code_digits and every res.company default', () => {
    expect(iqChartTemplateDefaults()).toEqual({
      // _get_iq_template_data, template_iq.py:9-13
      codeDigits: '6',
      company: {
        // _get_iq_res_company, template_iq.py:15-40
        accountFiscalCountryId: country('base.iq'),
        bankAccountCodePrefix: literal('1000'),
        cashAccountCodePrefix: literal('1009'),
        transferAccountCodePrefix: literal('1001'),
        accountDefaultPosReceivableAccountId: account('iq_account_100202'),
        incomeCurrencyExchangeAccountId: account('iq_account_400301'),
        expenseCurrencyExchangeAccountId: account('iq_account_500903'),
        accountJournalSuspenseAccountId: account('iq_account_100102'),
        accountJournalEarlyPayDiscountLossAccountId: account('iq_account_501107'),
        accountJournalEarlyPayDiscountGainAccountId: account('iq_account_400304'),
        defaultCashDifferenceIncomeAccountId: account('iq_account_400302'),
        defaultCashDifferenceExpenseAccountId: account('iq_account_500909'),
        deferredExpenseAccountId: account('iq_account_100416'),
        deferredRevenueAccountId: account('iq_account_200401'),
        expenseAccountId: account('iq_account_500101'),
        incomeAccountId: account('iq_account_400101'),
        receivableAccountId: account('iq_account_100201'),
        payableAccountId: account('iq_account_200101'),
        accountStockValuationId: account('iq_account_100502'),
        stockAccountProductionCostId: account('iq_account_100505'),
      },
    });
  });

  test('every xmlid target is a record of the IQ bundle', () => {
    const defaults = iqChartTemplateDefaults();
    const accountXmlids = new Set(IQ_ACCOUNTS.map((row) => row.xmlid));
    const countryXmlids = new Set(
      IQ_TAX_GROUPS.map((row) => 'base.' + row.countryCode.toLowerCase()),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = IQ_ACCOUNTS.filter((row) => row.xmlid !== 'iq_account_200101');
    const error = thrown(() => iqChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(IqLocalizationError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account iq_account_200101');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => iqChartTemplateDefaults(IQ_ACCOUNTS, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.iq');
  });
});
