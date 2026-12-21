import { describe, expect, test } from 'bun:test';

import {
  PK_ACCOUNTS,
  PK_COUNTS,
  PK_DEPRECIATION_MODELS,
  PK_TAXES,
  PK_TAX_GROUPS,
  type PkAccountBundleRow,
  type PkTaxBundleRow,
} from '../index';

const tax = (xmlid: string): PkTaxBundleRow => {
  const row = PK_TAXES.find((t) => t.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

const account = (xmlid: string): PkAccountBundleRow => {
  const row = PK_ACCOUNTS.find((a) => a.xmlid === xmlid);
  if (!row) throw new Error(`missing account ${xmlid}`);
  return row;
};

describe('PK bundle (l10n_pk template data)', () => {
  test('pins the CSV row counts', () => {
    // 199 account rows = 46 groups + 151 chart accounts + 2 journal defaults.
    expect(PK_COUNTS).toEqual({
      accountRows: 199,
      accountGroups: 46,
      chartAccounts: 151,
      journalDefaultAccounts: 2,
      depreciationModels: 5,
      taxGroups: 4,
      taxes: 13,
      saleTaxes: 9,
      purchaseTaxes: 4,
      percentTaxes: 11,
      codeTaxes: 2,
      withholdingTaxes: 2,
      furtherTaxes: 1,
      priceIncludedTaxes: 2,
      scopedTaxes: 10,
      repartitionLines: 52,
      taxAccountLines: 26,
    });
  });

  test('pins the standard 18% sale tax and its repartition accounts', () => {
    const row = tax('pk_sales_tax_gst_18');
    expect(row.name).toEqual({ en_US: 'GST 18%' });
    expect(row.typeTaxUse).toBe('sale');
    expect(row.taxScope).toBe('consu');
    expect(row.amount).toBe('18.0');
    expect(row.amountType).toBe('percent');
    expect(row.description).toEqual({ en_US: 'Standard Rated' });
    expect(row.invoiceLabel).toEqual({ en_US: '18%' });
    expect(row.taxGroupXmlid).toBe('tax_group_pk_general_sales');
    expect(row.isWithholdingTax).toBe(false);
    expect(row.isFurtherTax).toBe(false);
    expect(row.repartitionLines).toEqual([
      expect.objectContaining({
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
      }),
      expect.objectContaining({
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: 'l10n_pk_2110700',
      }),
      expect.objectContaining({
        repartitionType: 'base',
        documentType: 'refund',
        accountXmlid: null,
      }),
      expect.objectContaining({
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: 'l10n_pk_2110700',
      }),
    ]);
  });

  test('pins the code-based 3rd-schedule tax formula', () => {
    const row = tax('pk_sales_tax_gst_18_3rd');
    expect(row.amount).toBeNull();
    expect(row.amountType).toBe('code');
    expect(row.formula).toBe(
      'quantity * (product.lst_price * 0.18) * (100 / 118)  # Inclusive Factor',
    );
    expect(row.priceIncludeOverride).toBe('tax_included');
    expect(row.isBaseAffected).toBe(false);
  });

  test('pins the further tax and the withholding taxes', () => {
    const further = tax('pk_sales_tax_gst_ft_4');
    expect(further.isFurtherTax).toBe(true);
    expect(further.taxGroupXmlid).toBe('tax_group_pk_further');
    expect(further.amount).toBe('4.0');

    const itwht = tax('pk_sales_tax_itwht_5');
    expect(itwht.isWithholdingTax).toBe(true);
    expect(itwht.amount).toBe('-5.0');
    expect(itwht.taxGroupXmlid).toBe('tax_group_pk_income_wh');
    expect(itwht.repartitionLines.map((l) => l.accountXmlid)).toEqual([
      null,
      'l10n_pk_1220500',
      null,
      'l10n_pk_1220500',
    ]);

    const swht = tax('pk_sales_tax_swht_1_10th');
    expect(swht.isWithholdingTax).toBe(true);
    expect(swht.amount).toBe('-10.0');
    expect(swht.taxGroupXmlid).toBe('tax_group_pk_sale_wh');
  });

  test('every tax has four repartition lines and resolvable references', () => {
    const accountXmlids = new Set(PK_ACCOUNTS.map((a) => a.xmlid));
    const groupXmlids = new Set(PK_TAX_GROUPS.map((g) => g.xmlid));
    for (const row of PK_TAXES) {
      expect(row.repartitionLines).toHaveLength(4);
      if (row.taxGroupXmlid) expect(groupXmlids.has(row.taxGroupXmlid)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('pins the tax groups on base.pk', () => {
    expect(PK_TAX_GROUPS.map((g) => [g.xmlid, g.name.en_US, g.countryCode])).toEqual([
      ['tax_group_pk_general_sales', 'General Sales Tax', 'PK'],
      ['tax_group_pk_further', 'Further Tax', 'PK'],
      ['tax_group_pk_sale_wh', 'Sales Withholding Tax', 'PK'],
      ['tax_group_pk_income_wh', 'Income Tax Withholding', 'PK'],
    ]);
  });

  test('pins the account hierarchy and the depreciation models', () => {
    const group = account('l10n_pk_group_125');
    expect(group.code).toBe('125');
    expect(group.accountType).toBe('asset_current');
    expect(group.active).toBe(false);
    expect(group.parentXmlid).toBe('l10n_pk_group_12');

    const transfer = account('l10n_pk_1250500');
    expect(transfer.name).toEqual({ en_US: 'Liquidity Transfer' });
    expect(transfer.parentXmlid).toBe('l10n_pk_group_125');
    expect(transfer.reconcile).toBe(true);

    expect(PK_DEPRECIATION_MODELS).toEqual([
      {
        xmlid: 'asset_no_depreciation',
        method: 'no_depreciation',
        methodNumber: 0,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_3_year_linear',
        method: 'linear',
        methodNumber: 3,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_5_year_linear',
        method: 'linear',
        methodNumber: 5,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_10_year_linear',
        method: 'linear',
        methodNumber: 10,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_30_year_linear',
        method: 'linear',
        methodNumber: 30,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
    ]);
  });

  test('every account parent resolves inside the bundle', () => {
    const xmlids = new Set(PK_ACCOUNTS.map((a) => a.xmlid));
    for (const row of PK_ACCOUNTS) {
      if (row.parentXmlid) expect(xmlids.has(row.parentXmlid)).toBe(true);
    }
  });
});
