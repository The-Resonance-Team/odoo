import { describe, expect, test } from 'bun:test';

import {
  CA_ACCOUNTS,
  CA_PROVINCE_DEFAULT_TAXES,
  caCashDifferenceExpenseDescription,
  caChartTemplateDefaults,
  caDefaultTaxesForState,
  caFiscalPositionSequenceForState,
  type CaTemplateDefaultValue,
} from '@odoo/addon-l10n-ca';

const literal = (value: string | boolean): CaTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): CaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): CaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): CaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): Error => {
  try {
    run();
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected the mapping to throw');
};

describe('caChartTemplateDefaults (l10n_ca models/template_ca.py)', () => {
  test('code_digits is 0 and the CA company defaults target the CA bundle', () => {
    const defaults = caChartTemplateDefaults('BC');
    expect(defaults.codeDigits).toBe('0');
    expect(defaults.stateCode).toBe('BC');
    expect(defaults.company).toEqual({
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: country('base.ca'),
      accountDefaultPosReceivableAccountId: account('l10n_ca_accounts_receivable_pos'),
      incomeCurrencyExchangeAccountId: account('l10n_ca_foreign_exchange_gain'),
      expenseCurrencyExchangeAccountId: account('l10n_ca_foreign_exchange_loss'),
      accountJournalEarlyPayDiscountLossAccountId: account('l10n_ca_cash_discount_loss'),
      accountJournalEarlyPayDiscountGainAccountId: account('l10n_ca_cash_discount_gain'),
      accountSaleTaxId: tax('gstpst_sale_tax_12_bc'),
      accountPurchaseTaxId: tax('gstpst_purchase_tax_12_bc'),
      incomeAccountId: account('l10n_ca_sales_revenue'),
      expenseAccountId: account('l10n_ca_cost_of_goods_sold'),
      receivableAccountId: account('l10n_ca_accounts_receivable'),
      payableAccountId: account('l10n_ca_accounts_payable'),
      accountStockValuationId: account('l10n_ca_inventory_valuation'),
      defaultCashDifferenceIncomeAccountId: account('l10n_ca_cash_difference_gain'),
      defaultCashDifferenceExpenseAccountId: account('l10n_ca_cash_difference_loss'),
      accountJournalSuspenseAccountId: account('l10n_ca_bank_suspense_account'),
      transferAccountId: account('l10n_ca_funds_in_transfers'),
      deferredExpenseAccountId: account('l10n_ca_prepaid_expenses'),
      deferredRevenueAccountId: account('l10n_ca_deferred_revenue'),
      accountProductionWipAccountId: account('l10n_ca_work_in_progress'),
      downpaymentAccountId: account('l10n_ca_customer_deposits'),
    });
    expect(defaults.accounts).toEqual({
      l10n_ca_inventory_valuation: {
        accountStockVariationId: account('l10n_ca_inventory_variation'),
      },
    });
    expect(defaults.journals).toEqual({
      bank: { defaultAccountId: account('l10n_ca_bank') },
    });
  });

  test('the GST fallback applies to non-participating provinces and unknown states', () => {
    for (const state of ['AB', 'NT', 'NU', 'YT', 'ZZ', null]) {
      const defaults = caChartTemplateDefaults(state);
      expect(defaults.company.accountSaleTaxId).toEqual(tax('gst_sale_tax_5'));
      expect(defaults.company.accountPurchaseTaxId).toEqual(tax('gst_purchase_tax_5'));
    }
    expect(caChartTemplateDefaults('qc').company.accountSaleTaxId).toEqual(
      tax('gstqst_sale_tax_14975'),
    );
  });

  test('the province table is exactly template_ca.py:19-29', () => {
    expect(CA_PROVINCE_DEFAULT_TAXES).toEqual({
      BC: { saleXmlid: 'gstpst_sale_tax_12_bc', purchaseXmlid: 'gstpst_purchase_tax_12_bc' },
      MB: { saleXmlid: 'gstpst_sale_tax_12_mb', purchaseXmlid: 'gstpst_purchase_tax_12_mb' },
      QC: { saleXmlid: 'gstqst_sale_tax_14975', purchaseXmlid: 'gstqst_purchase_tax_14975' },
      SK: { saleXmlid: 'gstpst_sale_tax_11', purchaseXmlid: 'gstpst_purchase_tax_11' },
      ON: { saleXmlid: 'hst_sale_tax_13', purchaseXmlid: 'hst_purchase_tax_13' },
      NB: { saleXmlid: 'hst_sale_tax_15', purchaseXmlid: 'hst_purchase_tax_15' },
      NL: { saleXmlid: 'hst_sale_tax_15', purchaseXmlid: 'hst_purchase_tax_15' },
      NS: { saleXmlid: 'hst_sale_tax_14', purchaseXmlid: 'hst_purchase_tax_14' },
      PE: { saleXmlid: 'hst_sale_tax_15', purchaseXmlid: 'hst_purchase_tax_15' },
    });
    expect(caDefaultTaxesForState('on')).toEqual({
      saleXmlid: 'hst_sale_tax_13',
      purchaseXmlid: 'hst_purchase_tax_13',
    });
    expect(caDefaultTaxesForState(undefined)).toEqual({
      saleXmlid: 'gst_sale_tax_5',
      purchaseXmlid: 'gst_purchase_tax_5',
    });
  });

  test('the domestic fiscal position of a province is sequenced first', () => {
    expect(caFiscalPositionSequenceForState('ON')).toEqual({
      fiscal_position_template_on: { sequence: 1 },
    });
    expect(caFiscalPositionSequenceForState('qc')).toEqual({
      fiscal_position_template_qc: { sequence: 1 },
    });
    expect(caFiscalPositionSequenceForState('ZZ')).toEqual({});
    expect(caFiscalPositionSequenceForState(null)).toEqual({});
    // Not a Canadian state: Odoo's code list has no entry.
    expect(caFiscalPositionSequenceForState('NY')).toEqual({});
  });

  test('the cash difference description is only set for a CA fiscal country', () => {
    expect(caCashDifferenceExpenseDescription('CA')).toBe(
      'Losses resulting from discrepancies in cash balances or reconciliations',
    );
    expect(caCashDifferenceExpenseDescription('US')).toBeNull();
    expect(caCashDifferenceExpenseDescription(null)).toBeNull();
  });

  test('a bundle missing a referenced account fails closed', () => {
    const withoutBank = CA_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_ca_bank');
    const error = thrown(() => caChartTemplateDefaults(null, withoutBank));
    expect(error.message).toContain('journal.bank.defaultAccountId');
    expect(error.message).toContain('account.account l10n_ca_bank');
  });

  test('a fiscal position missing from the bundle fails closed', () => {
    const error = thrown(() => caFiscalPositionSequenceForState('ON', []));
    expect(error.message).toContain('account.fiscal.position fiscal_position_template_on');
  });
});
