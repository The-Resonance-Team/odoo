import { describe, expect, test } from 'bun:test';

import {
  US_ACCOUNTS,
  US_COUNTS,
  US_DEPRECIATION_MODELS,
  US_FISCAL_POSITIONS,
  US_PROVENANCE,
  US_TAXES,
  US_TAX_GROUPS,
} from '@odoo/addon-l10n-us-account';

describe('US bundle (l10n_us_account template data)', () => {
  test('pins the generated counts', () => {
    expect(US_COUNTS).toEqual({
      accounts: 129,
      taxGroups: 23,
      fiscalPositions: 2,
      taxes: 46,
      repartitionLines: 184,
      fiscalPositionLinks: 46,
      depreciationModels: 6,
      tagNames: 0,
    });
    expect(US_ACCOUNTS).toHaveLength(129);
    expect(US_TAX_GROUPS).toHaveLength(23);
    expect(US_FISCAL_POSITIONS).toHaveLength(2);
    expect(US_TAXES).toHaveLength(46);
    expect(US_DEPRECIATION_MODELS).toHaveLength(6);
  });

  test('records the pinned provenance', () => {
    expect(US_PROVENANCE.module).toBe('l10n_us_account');
    expect(US_PROVENANCE.template).toBe('us');
    expect(US_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(US_PROVENANCE.sources).toContain('data/template/account.depreciation.model-us.csv');
  });

  test('tax groups carry the US country and the CSV name', () => {
    const group = US_TAX_GROUPS.find((row) => row.xmlid === 'account_tax_group_us_6');
    expect(group).toEqual({
      xmlid: 'account_tax_group_us_6',
      name: { en_US: 'Tax 6%' },
      countryCode: 'US',
    });
    expect(US_TAX_GROUPS.every((row) => row.countryCode === 'US')).toBe(true);
  });

  test('a sale tax has Odoo default amount_type, four repartition lines and the domestic position', () => {
    const tax = US_TAXES.find((row) => row.xmlid === 'account_tax_us_sale_6');
    expect(tax?.sequence).toBeNull();
    expect(tax?.amount).toBe('6');
    expect(tax?.amountType).toBe('percent');
    expect(tax?.typeTaxUse).toBe('sale');
    expect(tax?.taxGroupXmlid).toBe('account_tax_group_us_6');
    expect(tax?.fiscalPositionXmlids).toEqual(['account_fiscal_position_us_domestic']);
    expect(tax?.includeBaseAmount).toBe(false);
    expect(tax?.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: [],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: [],
        accountXmlid: 'account_account_us_tax_received',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: [],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: [],
        accountXmlid: 'account_account_us_tax_received',
      },
    ]);
  });

  test('purchase taxes post to Tax Paid and sale taxes to Tax Received', () => {
    const purchase = US_TAXES.find((row) => row.xmlid === 'account_tax_us_purchase_6');
    const sale = US_TAXES.find((row) => row.xmlid === 'account_tax_us_sale_6');
    expect(purchase?.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'account_account_us_tax_paid',
      null,
      'account_account_us_tax_paid',
    ]);
    expect(sale?.repartitionLines[1]?.accountXmlid).toBe('account_account_us_tax_received');
  });

  test('every sale tax has its purchase twin at the same rate', () => {
    const saleRates = US_TAXES.filter((row) => row.typeTaxUse === 'sale').map((row) => row.amount);
    const purchaseRates = US_TAXES.filter((row) => row.typeTaxUse === 'purchase').map(
      (row) => row.amount,
    );
    expect(purchaseRates).toEqual(saleRates);
    expect(saleRates).toHaveLength(23);
  });

  test('accounts keep parent, depreciation model, tag and no code', () => {
    const technology = US_ACCOUNTS.find((row) => row.xmlid === 'account_account_us_technology');
    expect(technology?.accountType).toBe('asset_fixed');
    expect(technology?.depreciationModelXmlid).toBe('asset_36_months_linear');
    expect(technology?.code).toBeNull();
    expect(technology?.tagXmlids).toEqual(['account.account_tag_non_applicable']);
    const salaries = US_ACCOUNTS.find((row) => row.xmlid === 'account_account_us_salaries');
    expect(salaries?.parentXmlid).toBe('us_group_61');
    expect(US_ACCOUNTS.every((row) => row.code === null)).toBe(true);
  });

  test('fiscal positions: domestic on US, foreign trade without a country', () => {
    expect(US_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'account_fiscal_position_us_domestic',
        sequence: 0,
        name: { en_US: 'Domestic' },
        autoApply: true,
        vatRequired: false,
        active: true,
        countryCode: 'US',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'account_fiscal_position_us_export',
        sequence: 0,
        name: { en_US: 'Foreign Trade' },
        autoApply: true,
        vatRequired: false,
        active: true,
        countryCode: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('depreciation models keep the CSV linear and no-depreciation values', () => {
    expect(US_DEPRECIATION_MODELS.find((row) => row.xmlid === 'asset_36_months_linear')).toEqual({
      xmlid: 'asset_36_months_linear',
      method: 'linear',
      methodNumber: 36,
      methodPeriod: 1,
      methodProgressFactor: null,
    });
    expect(US_DEPRECIATION_MODELS.find((row) => row.xmlid === 'asset_no_depreciation')).toEqual({
      xmlid: 'asset_no_depreciation',
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
    expect(US_DEPRECIATION_MODELS.map((row) => row.methodNumber)).toEqual([
      0, 36, 60, 84, 180, 468,
    ]);
  });
});
