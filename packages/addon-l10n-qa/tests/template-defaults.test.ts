import { describe, expect, test } from 'bun:test';

import {
  QA_ACCOUNTS,
  QA_COUNTRY_XMLID,
  QaTemplateError,
  qaChartTemplateDefaults,
  qaTemplateAccountClosure,
  type QaTemplateDefaultValue,
} from '@odoo/addon-l10n-qa';

const literal = (value: string | boolean): QaTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): QaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): QaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): QaTemplateError => {
  try {
    run();
  } catch (error) {
    return error as QaTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('qaChartTemplateDefaults (l10n_qa template_qa.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(qaChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_qa_res_company, template_qa.py:18-37
        accountFiscalCountryId: country('base.qa'),
        bankAccountCodePrefix: literal('1000'),
        cashAccountCodePrefix: literal('1009'),
        transferAccountCodePrefix: literal('1001'),
        accountDefaultPosReceivableAccountId: account('qa_account_100202'),
        incomeCurrencyExchangeAccountId: account('qa_account_400301'),
        expenseCurrencyExchangeAccountId: account('qa_account_500903'),
        accountJournalSuspenseAccountId: account('qa_account_100102'),
        accountJournalEarlyPayDiscountLossAccountId: account('qa_account_501107'),
        accountJournalEarlyPayDiscountGainAccountId: account('qa_account_400304'),
        defaultCashDifferenceIncomeAccountId: account('qa_account_400302'),
        defaultCashDifferenceExpenseAccountId: account('qa_account_500909'),
        deferredExpenseAccountId: account('qa_account_100416'),
        deferredRevenueAccountId: account('qa_account_200401'),
        expenseAccountId: account('qa_account_500101'),
        incomeAccountId: account('qa_account_400101'),
        receivableAccountId: account('qa_account_100201'),
        payableAccountId: account('qa_account_200101'),
        accountStockValuationId: account('qa_account_100502'),
        stockAccountProductionCostId: account('qa_account_100505'),
      },
      accounts: {
        // _get_qa_account_account, template_qa.py:43-46
        qa_account_100502: { accountStockVariationId: account('qa_account_500101') },
      },
    });
  });

  test('the fiscal country ref is the QA chart country', () => {
    const value = qaChartTemplateDefaults().company['accountFiscalCountryId'];
    expect(value).toEqual(country('base.qa'));
    expect(QA_COUNTRY_XMLID).toBe('base.qa');
  });

  test('every account target exists and is an active leaf of the QA bundle', () => {
    const defaults = qaChartTemplateDefaults();
    const byXmlid = new Map(QA_ACCOUNTS.map((row) => [row.xmlid, row]));
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of values) {
      if (value.kind !== 'ref' || value.model !== 'account.account') continue;
      const row = byXmlid.get(value.xmlid);
      expect(row).toBeDefined();
      expect(row?.active).toBe(true);
      expect(row?.parentXmlid).not.toBeNull();
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPosReceivable = QA_ACCOUNTS.filter((row) => row.xmlid !== 'qa_account_100202');
    const error = thrown(() => qaChartTemplateDefaults(withoutPosReceivable));
    expect(error).toBeInstanceOf(QaTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account qa_account_100202');
  });

  test('the first missing account in source order fails closed', () => {
    const withoutCostOfSales = QA_ACCOUNTS.filter((row) => row.xmlid !== 'qa_account_500101');
    const error = thrown(() => qaChartTemplateDefaults(withoutCostOfSales));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.expenseAccountId');
    expect(error.message).toContain('account.account qa_account_500101');
  });
});

describe('qaTemplateAccountClosure', () => {
  const expectedXmlids = [
    'qa_account_100102',
    'qa_account_100201',
    'qa_account_100202',
    'qa_account_100416',
    'qa_account_100502',
    'qa_account_100505',
    'qa_account_200101',
    'qa_account_200401',
    'qa_account_400101',
    'qa_account_400301',
    'qa_account_400302',
    'qa_account_400304',
    'qa_account_500101',
    'qa_account_500903',
    'qa_account_500909',
    'qa_account_501107',
    'qa_group_02',
    'qa_group_04',
    'qa_group_06',
    'qa_group_07',
    'qa_group_11',
    'qa_group_14',
    'qa_group_17',
    'qa_group_19',
    'qa_group_20',
    'qa_group_30',
    'qa_group_31',
  ];

  test('is exactly the 27-row parent closure of the template defaults', () => {
    const closure = qaTemplateAccountClosure();
    expect(closure).toHaveLength(27);
    expect(closure.map((row) => row.xmlid).sort()).toEqual(expectedXmlids);
  });

  test('orders every parent before its children and has no duplicates', () => {
    const closure = qaTemplateAccountClosure();
    const index = new Map(closure.map((row, i) => [row.xmlid, i]));
    expect(index.size).toBe(closure.length);
    for (const row of closure) {
      if (row.parentXmlid === null) continue;
      const parentIndex = index.get(row.parentXmlid);
      expect(parentIndex).toBeDefined();
      expect(parentIndex as number).toBeLessThan(index.get(row.xmlid) as number);
    }
  });

  test('contains every account the defaults reference', () => {
    const defaults = qaChartTemplateDefaults();
    const closure = new Set(qaTemplateAccountClosure().map((row) => row.xmlid));
    for (const value of Object.values(defaults.company)) {
      if (value.kind === 'ref' && value.model === 'account.account') {
        expect(closure.has(value.xmlid)).toBe(true);
      }
    }
    for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
      expect(closure.has(xmlid)).toBe(true);
      for (const value of Object.values(fields)) {
        if (value.kind === 'ref' && value.model === 'account.account') {
          expect(closure.has(value.xmlid)).toBe(true);
        }
      }
    }
  });
});
