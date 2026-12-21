import { describe, expect, test } from 'bun:test';

import {
  EG_ACCOUNTS,
  EG_COUNTS,
  EG_DEPRECIATION_MODELS,
  EG_FISCAL_POSITIONS,
  EG_PROVENANCE,
  EG_TAG_NAMES,
  EG_TAXES,
  EG_TAX_GROUPS,
} from '@odoo/addon-l10n-eg';

describe('Egypt chart data bundle (pinned odoo-old 67611077d3ee)', () => {
  test('pins the CSV counts', () => {
    expect(EG_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(EG_COUNTS).toEqual({
      accountRows: 235,
      taxGroups: 7,
      fiscalPositions: 2,
      depreciationModels: 5,
      taxes: 15,
      percentTaxes: 10,
      divisionTaxes: 5,
      repartitionLines: 66,
      tagNames: 24,
      fiscalPositionLinks: 20,
      inactiveTaxes: 4,
      withholdingTaxes: 3,
    });
    expect(EG_ACCOUNTS).toHaveLength(EG_COUNTS.accountRows);
    expect(EG_TAX_GROUPS).toHaveLength(EG_COUNTS.taxGroups);
    expect(EG_FISCAL_POSITIONS).toHaveLength(EG_COUNTS.fiscalPositions);
    expect(EG_DEPRECIATION_MODELS).toHaveLength(EG_COUNTS.depreciationModels);
    expect(EG_TAXES).toHaveLength(EG_COUNTS.taxes);
  });

  test('accounts keep unique 6-digit codes and resolve their parents', () => {
    const xmlids = new Set(EG_ACCOUNTS.map((account) => account.xmlid));
    expect(xmlids.size).toBe(EG_ACCOUNTS.length);
    expect(new Set(EG_ACCOUNTS.map((account) => account.code)).size).toBe(EG_ACCOUNTS.length);
    for (const account of EG_ACCOUNTS) {
      expect(account.code).toMatch(/^[0-9]{6}$/);
      if (account.parentXmlid) expect(xmlids.has(account.parentXmlid)).toBe(true);
    }
  });

  test('the first account keeps its inactive flag and translated name', () => {
    expect(EG_ACCOUNTS[0]).toEqual({
      xmlid: 'egy_account_100000',
      parentXmlid: null,
      name: { en_US: 'Intangible Assets', ar_001: 'الأصول غير الملموسة' },
      code: '100000',
      accountType: 'asset_fixed',
      reconcile: false,
      nonTrade: false,
      description: null,
      depreciationModelXmlid: null,
      active: false,
    });
    expect(
      EG_ACCOUNTS.filter((account) => !account.active).map((account) => account.xmlid),
    ).toEqual([
      'egy_account_100000',
      'egy_account_110000',
      'egy_account_120000',
      'egy_account_130000',
      'egy_account_140000',
      'egy_account_150000',
      'egy_account_160000',
      'egy_account_200000',
      'egy_account_210000',
      'egy_account_220000',
      'egy_account_230000',
      'egy_account_400000',
      'egy_account_410000',
      'egy_account_420000',
      'egy_account_430000',
      'egy_account_440000',
      'egy_account_500000',
      'egy_account_510000',
      'egy_account_520000',
      'egy_account_600000',
    ]);
  });

  test('tax groups are Egyptian and keep their subtotal and Arabic names', () => {
    for (const group of EG_TAX_GROUPS) expect(group.countryCode).toBe('EG');
    expect(EG_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'eg_tax_vat',
      'eg_tax_vat_0',
      'eg_tax_group_exempt',
      'eg_tax_group_withholding_1',
      'eg_tax_group_withholding_3',
      'eg_tax_group_withholding_5',
      'eg_tax_group_import_vat',
    ]);
    expect(EG_TAX_GROUPS[0]).toEqual({
      xmlid: 'eg_tax_vat',
      name: { en_US: 'VAT 14%', ar_001: 'قيمة مضافة %14' },
      countryCode: 'EG',
      precedingSubtotal: null,
    });
    expect(EG_TAX_GROUPS[3]?.precedingSubtotal).toBe('Subtotal W/O WHTax');
  });

  test('fiscal positions keep their sequence, auto-apply and country', () => {
    expect(EG_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'account_fiscal_position_egypt',
        name: { en_US: 'Egypt' },
        sequence: 19,
        autoApply: true,
        countryCode: 'EG',
      },
      {
        xmlid: 'account_fiscal_position_non_egypt',
        name: { en_US: 'Non-Egypt' },
        sequence: 20,
        autoApply: true,
        countryCode: null,
      },
    ]);
  });

  test('depreciation models keep their method and duration', () => {
    expect(
      EG_DEPRECIATION_MODELS.map((model) => [model.xmlid, model.method, model.methodNumber]),
    ).toEqual([
      ['asset_no_depreciation', 'no_depreciation', 0],
      ['asset_3_year_linear', 'linear', 3],
      ['asset_5_year_linear', 'linear', 5],
      ['asset_10_year_linear', 'linear', 10],
      ['asset_30_year_linear', 'linear', 30],
    ]);
    for (const model of EG_DEPRECIATION_MODELS) expect(model.methodPeriod).toBe(12);
  });

  test('the 14% sale tax keeps its tags, accounts and fiscal position', () => {
    expect(EG_TAXES.find((tax) => tax.xmlid === 'eg_standard_sale_14')).toEqual({
      xmlid: 'eg_standard_sale_14',
      name: { en_US: '14%' },
      description: { ar_001: 'قيمة مضافة %14' },
      invoiceLabel: { en_US: '14%' },
      active: true,
      typeTaxUse: 'sale',
      amount: '14.0',
      amountType: 'percent',
      priceIncludeOverride: null,
      taxExigibility: 'on_invoice',
      isWithholdingTax: false,
      cashBasisTransitionAccountXmlid: null,
      etaCode: 't1_v009',
      taxGroupXmlid: 'eg_tax_vat',
      fiscalPositionXmlids: ['account_fiscal_position_egypt'],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['1b'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['1t'],
          accountXmlid: 'egy_account_220300',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['1b'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['1t'],
          accountXmlid: 'egy_account_220300',
        },
      ],
    });
  });

  test('the import tax is a division tax included in the price', () => {
    const tax = EG_TAXES.find((entry) => entry.xmlid === 'eg_standard_import');
    expect(tax).toMatchObject({
      amount: '100.0',
      amountType: 'division',
      priceIncludeOverride: 'tax_included',
      taxGroupXmlid: 'eg_tax_group_import_vat',
      description: { en_US: 'Import - Only VAT', ar_001: 'قيمة مضافة %14' },
    });
    expect(tax?.repartitionLines.map((line) => [line.repartitionType, line.tagNames])).toEqual([
      ['base', []],
      ['tax', ['9t']],
      ['base', []],
      ['tax', ['9t']],
    ]);
  });

  test('withholding taxes split deducted and gross with cash-basis accounts', () => {
    const deducted = EG_TAXES.filter((tax) => tax.isWithholdingTax);
    expect(deducted.map((tax) => [tax.xmlid, tax.amount, tax.active])).toEqual([
      ['eg_withholding_contracting_deducted', '-1.0', false],
      ['eg_withholding_services_deducted', '-3.0', false],
      ['eg_withholding_all_types_deducted', '-5.0', false],
    ]);
    const gross = EG_TAXES.filter((tax) => tax.taxExigibility === 'on_payment');
    expect(
      gross.map((tax) => [tax.xmlid, tax.amount, tax.cashBasisTransitionAccountXmlid]),
    ).toEqual([
      ['eg_withholding_contracting_gross', '1.0', 'egy_account_210801'],
      ['eg_withholding_services_gross', '3.0', 'egy_account_210801'],
      ['eg_withholding_all_types_gross', '5.0', 'egy_account_210801'],
    ]);
    expect(
      gross[0]?.repartitionLines.map((line) => [
        line.repartitionType,
        line.factorPercent,
        line.accountXmlid,
      ]),
    ).toEqual([
      ['base', '100', null],
      ['tax', '100', 'egy_account_210803'],
      ['tax', '-100', 'egy_account_210800'],
      ['base', '100', null],
      ['tax', '100', 'egy_account_210803'],
      ['tax', '-100', 'egy_account_210800'],
    ]);
  });

  test('every tax reference resolves and tag names are exactly the repartition tags', () => {
    const accountXmlids = new Set(EG_ACCOUNTS.map((account) => account.xmlid));
    const groupXmlids = new Set(EG_TAX_GROUPS.map((group) => group.xmlid));
    const positionXmlids = new Set(EG_FISCAL_POSITIONS.map((position) => position.xmlid));
    const tags = new Set<string>();
    for (const tax of EG_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(positionXmlids.has(position)).toBe(true);
      }
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
        for (const tag of line.tagNames) tags.add(tag);
      }
    }
    expect([...tags]).toEqual([...EG_TAG_NAMES]);
  });
});
