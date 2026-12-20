import { describe, expect, test } from 'bun:test';

import {
  idChartTemplateDefaults,
  IdLocalizationError,
  ID_ACCOUNTS,
  ID_TAX_GROUPS,
  ID_TAXES,
} from '@odoo/addon-l10n-id';

describe('l10n_id chart-template defaults', () => {
  test('eight-digit account codes (template_id.py:9-13)', () => {
    expect(idChartTemplateDefaults().codeDigits).toBe('8');
  });

  test('company defaults mirror _get_id_res_company exactly', () => {
    const company = idChartTemplateDefaults().company;
    expect(Object.keys(company)).toHaveLength(26);
    expect(company['angloSaxonAccounting']).toEqual({ kind: 'literal', value: true });
    expect(company['bankAccountCodePrefix']).toEqual({ kind: 'literal', value: '1112' });
    expect(company['cashAccountCodePrefix']).toEqual({ kind: 'literal', value: '1111' });
    expect(company['accountFiscalCountryId']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.id',
    });
    expect(company['accountSaleTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'tax_ST4',
    });
    expect(company['accountPurchaseTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'tax_PT4',
    });
    expect(company['transferAccountId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'l10n_id_19999991',
    });
    expect(company['deferredExpenseAccountId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'l10n_id_11210040',
    });
    expect(company['accountInvoicedNotDeliveredId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'l10n_id_28110030',
    });
  });

  test('account defaults cover the 17 template entries', () => {
    const accounts = idChartTemplateDefaults().accounts;
    expect(Object.keys(accounts)).toHaveLength(17);
    expect(accounts['l10n_id_11300180']).toEqual({
      accountStockExpenseId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_id_66110100',
      },
      accountStockVariationId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_id_66110130',
      },
    });
    expect(accounts['l10n_id_12210200']).toEqual({
      assetDepreciationAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_id_12281200',
      },
      assetExpenseAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_id_67100010',
      },
    });
    expect(accounts['l10n_id_12210700']).toEqual({
      assetDepreciationAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_id_12281700',
      },
      assetExpenseAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'l10n_id_67100160',
      },
    });
  });

  test('journals and cash rounding mirror the template', () => {
    const defaults = idChartTemplateDefaults();
    expect(defaults.journals).toEqual({
      bank: {
        defaultAccountId: {
          kind: 'ref',
          model: 'account.account',
          xmlid: 'l10n_id_11120004',
        },
      },
      cash: {
        name: { kind: 'text', value: { en_US: 'Cash' } },
        type: { kind: 'literal', value: 'cash' },
        defaultAccountId: {
          kind: 'ref',
          model: 'account.account',
          xmlid: 'l10n_id_11110001',
        },
      },
    });
    expect(defaults.cashRounding).toEqual({
      cash_rounding_id_half_up: {
        name: {
          kind: 'text',
          value: {
            en_US: 'Tax Amount Rounding (IDR)',
            id: 'Pembulatan Jumlah Pajak (IDR)',
          },
        },
        rounding: { kind: 'literal', value: 1 },
        companyId: { kind: 'company' },
        profitAccountId: {
          kind: 'ref',
          model: 'account.account',
          xmlid: 'l10n_id_81100040',
        },
        lossAccountId: {
          kind: 'ref',
          model: 'account.account',
          xmlid: 'l10n_id_69000000',
        },
      },
    });
  });

  test('every shipped reference resolves', () => {
    const defaults = idChartTemplateDefaults();
    const refs = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.cashRounding).flatMap((fields) => Object.values(fields)),
    ].filter((value) => value.kind === 'ref');
    expect(refs.length).toBe(61);
  });

  test('fails closed on a bundle missing a referenced account', () => {
    const accounts = ID_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_id_99900002');
    let caught: unknown;
    try {
      idChartTemplateDefaults(accounts, ID_TAXES, ID_TAX_GROUPS);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(IdLocalizationError);
    expect((caught as IdLocalizationError).code).toBe('unknown_template_default_target');
    expect((caught as IdLocalizationError).message).toContain(
      'company.defaultCashDifferenceIncomeAccountId -> account.account l10n_id_99900002',
    );
  });

  test('fails closed on a bundle missing a referenced tax', () => {
    const taxes = ID_TAXES.filter((row) => row.xmlid !== 'tax_PT4');
    expect(() => idChartTemplateDefaults(ID_ACCOUNTS, taxes, ID_TAX_GROUPS)).toThrow(
      /accountPurchaseTaxId -> account.tax tax_PT4/,
    );
  });
});
