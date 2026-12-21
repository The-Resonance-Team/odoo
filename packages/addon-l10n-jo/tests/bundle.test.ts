import { describe, expect, test } from 'bun:test';

import {
  JO_ACCOUNTS,
  JO_COUNTS,
  JO_FISCAL_POSITIONS,
  JO_PROVENANCE,
  JO_TAX_GROUPS,
  JO_TAXES,
  type JoTaxBundleRow,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_jo/data/template/*.csv
// Expected values are transcribed from those CSVs at commit 67611077d3ee.

const accounts = new Map(JO_ACCOUNTS.map((row) => [row.xmlid, row]));
const taxes = new Map(JO_TAXES.map((row) => [row.xmlid, row]));
const groups = new Map(JO_TAX_GROUPS.map((row) => [row.xmlid, row]));
const positions = new Map(JO_FISCAL_POSITIONS.map((row) => [row.xmlid, row]));

describe('JO chart bundle', () => {
  test('pins the generator counts', () => {
    expect(JO_COUNTS).toEqual({
      accountRows: 169,
      taxGroups: 5,
      fiscalPositions: 2,
      taxes: 29,
      percentTaxes: 23,
      groupTaxes: 0,
      divisionTaxes: 6,
      repartitionLines: 116,
      tagReferences: 76,
      distinctTagNames: 38,
      fiscalPositionLinks: 30,
      originalTaxLinks: 1,
    });
  });

  test('keeps the provenance and unique xmlids', () => {
    expect(JO_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(JO_PROVENANCE.template).toBe('jo_standard');
    expect(accounts.size).toBe(JO_ACCOUNTS.length);
    expect(taxes.size).toBe(JO_TAXES.length);
    expect(groups.size).toBe(JO_TAX_GROUPS.length);
    expect(positions.size).toBe(JO_FISCAL_POSITIONS.length);
  });

  test('resolves every parent, group, position, original tax and repartition account', () => {
    const missingParents = JO_ACCOUNTS.filter(
      (row) => row.parentXmlid !== null && !accounts.has(row.parentXmlid),
    ).map((row) => `${row.xmlid}->${row.parentXmlid}`);
    expect(missingParents).toEqual([]);

    const dangling = JO_TAXES.flatMap((tax) => [
      ...(tax.taxGroupXmlid && !groups.has(tax.taxGroupXmlid) ? [`group ${tax.xmlid}`] : []),
      ...tax.fiscalPositionXmlids
        .filter((fp) => !positions.has(fp))
        .map((fp) => `fp ${tax.xmlid}->${fp}`),
      ...tax.originalTaxXmlids
        .filter((o) => !taxes.has(o))
        .map((o) => `original ${tax.xmlid}->${o}`),
      ...tax.repartitionLines
        .filter((line) => line.accountXmlid !== null && !accounts.has(line.accountXmlid))
        .map((line) => `account ${tax.xmlid}->${line.accountXmlid}`),
    ]);
    expect(dangling).toEqual([]);
  });

  test('transcribes a receivable account with parent, flags and Arabic name', () => {
    expect(accounts.get('jo_account_100201')).toEqual({
      xmlid: 'jo_account_100201',
      name: { en_US: 'Accounts Receivable', ar_001: 'الحسابات المدينة' },
      code: '100201',
      accountType: 'asset_receivable',
      reconcile: true,
      nonTrade: null,
      active: true,
      parentXmlid: 'jo_group_04',
    });
  });

  test('keeps inactive group rows and null for unset boolean cells', () => {
    expect(accounts.get('jo_group_02')?.active).toBe(false);
    expect(accounts.get('jo_group_02')?.reconcile).toBeNull();
    expect(accounts.get('jo_account_100201')?.active).toBe(true);
  });

  test('transcribes the 16% purchase tax with all four repartition lines', () => {
    const tax = taxes.get('jo_standard_purchase_16') as JoTaxBundleRow;
    expect(tax.amount).toBe('16.0');
    expect(tax.amountType).toBe('percent');
    expect(tax.typeTaxUse).toBe('purchase');
    expect(tax.taxGroupXmlid).toBe('jo_tax_group_16');
    expect(tax.fiscalPositionXmlids).toEqual(['account_fiscal_position_jordan']);
    expect(tax.repartitionLines).toEqual([
      { repartitionType: 'base', documentType: 'invoice', tagNames: ['2a_b'], accountXmlid: null },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        tagNames: ['2a_t'],
        accountXmlid: 'jo_account_200901',
      },
      { repartitionType: 'base', documentType: 'refund', tagNames: ['2a_b'], accountXmlid: null },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        tagNames: ['2a_t'],
        accountXmlid: 'jo_account_200901',
      },
    ]);
  });

  test('keeps the division (tax-included) taxes exact', () => {
    const tax = taxes.get('jo_standard_purchase_import_16_t') as JoTaxBundleRow;
    expect(tax.amount).toBe('100.0');
    expect(tax.amountType).toBe('division');
    expect(tax.includeBaseAmount).toBe(true);
    expect(tax.priceIncludeOverride).toBe('tax_included');
  });

  test('keeps the export tax original link and fiscal position', () => {
    const tax = taxes.get('jo_zero_sale_export') as JoTaxBundleRow;
    expect(tax.originalTaxXmlids).toEqual(['jo_standard_sale_16']);
    expect(tax.fiscalPositionXmlids).toEqual(['account_fiscal_position_non_jordan']);
  });

  test('keeps the multi-position link of the exempt purchase tax', () => {
    const tax = taxes.get('eg_zero_purchase_exempted') as JoTaxBundleRow;
    expect(tax.fiscalPositionXmlids).toEqual([
      'account_fiscal_position_jordan',
      'account_fiscal_position_non_jordan',
    ]);
  });

  test("transcribes the tax groups, including Odoo's 16% Arabic label", () => {
    expect(JO_TAX_GROUPS).toHaveLength(5);
    // The 16% group's Arabic label says 10% in the Odoo source; kept verbatim.
    expect(groups.get('jo_tax_group_16')).toEqual({
      xmlid: 'jo_tax_group_16',
      name: { en_US: 'Tax 16%', ar_001: '10% ضريبة' },
      countryCode: 'JO',
    });
    expect(JO_TAX_GROUPS.every((group) => group.countryCode === 'JO')).toBe(true);
  });

  test('transcribes the two fiscal positions', () => {
    expect(positions.get('account_fiscal_position_jordan')).toEqual({
      xmlid: 'account_fiscal_position_jordan',
      name: { en_US: 'Jordan', ar_001: 'الأردن' },
      sequence: 19,
      autoApply: true,
      countryCode: 'JO',
    });
    expect(positions.get('account_fiscal_position_non_jordan')).toEqual({
      xmlid: 'account_fiscal_position_non_jordan',
      name: { en_US: 'Non-Jordan', ar_001: 'غير الأردن' },
      sequence: 20,
      autoApply: true,
      countryCode: null,
    });
  });
});
