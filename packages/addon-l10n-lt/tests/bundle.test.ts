import { describe, expect, test } from 'bun:test';

import {
  LT_ACCOUNTS,
  LT_COUNTS,
  LT_FISCAL_POSITIONS,
  LT_TAGS,
  LT_TAXES,
  LT_TAX_GROUPS,
  LT_TAG_NAMES,
  type LtTaxBundleRow,
} from '@odoo/addon-l10n-lt';

const tax = (xmlid: string): LtTaxBundleRow => {
  const found = LT_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('LT bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 189 accounts, 5 groups, 4 positions, 57 taxes, 260 lines, 87 tags', () => {
    expect(LT_COUNTS).toEqual({
      accountRows: 189,
      taxGroups: 5,
      fiscalPositions: 4,
      taxes: 57,
      percentTaxes: 57,
      groupTaxes: 0,
      repartitionLines: 260,
      tagRows: 87,
      tagNames: 23,
      taxesWithTaxCode: 57,
      fiscalPositionLinks: 89,
      alternativeLinks: 9,
      accountTagLinks: 189,
    });
    expect(LT_ACCOUNTS).toHaveLength(189);
    expect(LT_TAX_GROUPS).toHaveLength(5);
    expect(LT_FISCAL_POSITIONS).toHaveLength(4);
    expect(LT_TAXES).toHaveLength(57);
    expect(LT_TAGS).toHaveLength(87);
    expect(LT_TAG_NAMES).toHaveLength(23);
  });

  test('every tax is a percent tax with a base/tax invoice/refund repartition', () => {
    expect(LT_TAXES.every((row) => row.amountType === 'percent')).toBe(true);
    expect(LT_TAXES.every((row) => row.taxCode !== null)).toBe(true);
    const seenCodes = new Set(LT_TAXES.map((row) => row.taxCode));
    expect(seenCodes.size).toBeGreaterThan(20);
    expect(LT_TAXES.filter((row) => row.repartitionLines.length === 4)).toHaveLength(41);
    const reversed = LT_TAXES.filter((row) => row.repartitionLines.length === 6);
    expect(reversed).toHaveLength(16);
    for (const row of LT_TAXES) {
      const half = row.repartitionLines.length / 2;
      expect(row.repartitionLines.map((line) => line.documentType)).toEqual([
        ...Array<string>(half).fill('invoice'),
        ...Array<string>(half).fill('refund'),
      ]);
      for (const side of [row.repartitionLines.slice(0, half), row.repartitionLines.slice(half)]) {
        expect(side[0]?.repartitionType).toBe('base');
        expect(side.slice(1).map((line) => line.repartitionType)).toEqual(
          Array<string>(half - 1).fill('tax'),
        );
      }
    }
    for (const row of reversed) {
      expect(row.repartitionLines.slice(2, 3).map((line) => line.factorPercent)).toEqual(['-100']);
      expect(row.repartitionLines.slice(5, 6).map((line) => line.factorPercent)).toEqual(['-100']);
    }
  });

  test('the standard sale and purchase taxes are the 21% pair', () => {
    expect(tax('account_tax_template_sales_21').amount).toBe('21.0');
    expect(tax('account_tax_template_sales_21').taxCode).toBe('PVM1');
    expect(tax('account_tax_template_purchase_21').amount).toBe('21.0');
    expect(tax('account_tax_template_purchase_21').taxCode).toBe('PVM1');
    expect(tax('account_tax_template_sales_5').amount).toBe('5.0');
    expect(tax('account_tax_template_sales_9').amount).toBe('9.0');
    expect(tax('account_tax_template_sales_12').amount).toBe('12.0');
  });

  test('a 0% export tax keeps its fiscal position and original tax links', () => {
    const exportTax = tax('account_tax_template_sales_0_vat12');
    expect(exportTax.taxGroupXmlid).toBe('tax_group_vat_0');
    expect(exportTax.fiscalPositionXmlids).toEqual(['account_fiscal_position_template_out_eu']);
    expect(exportTax.originalTaxXmlids).toEqual(['account_tax_template_sales_21']);
    expect(exportTax.name).toEqual({ en_US: '0% EX' });
    expect(exportTax.description).toEqual({
      en_US: 'Sale 0% (VAT12) export',
      lt_LT: 'Pardavimo 0% (PVM12) eksportas',
    });
  });

  test('a reversed purchase tax keeps the negative tax repartition factor', () => {
    const reversed = tax('account_tax_template_purchase_reversed_5');
    const factors = reversed.repartitionLines.map((line) => line.factorPercent);
    expect(factors).toEqual(['100', '100', '-100', '100', '100', '-100']);
    expect(reversed.repartitionLines[2]?.tagNames).toEqual(['33_tax']);
    expect(reversed.repartitionLines[2]?.accountXmlid).toBe('account_account_template_4492');
  });

  test('tax groups and fiscal positions carry their country data', () => {
    expect(LT_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_vat_0',
      'tax_group_vat_5',
      'tax_group_vat_9',
      'tax_group_vat_12',
      'tax_group_vat_21',
    ]);
    expect(LT_TAX_GROUPS.every((group) => group.countryCode === 'LT')).toBe(true);
    expect(LT_TAX_GROUPS[4]?.name).toEqual({ en_US: 'VAT 21%', lt_LT: 'PVM 21%' });
    expect(
      LT_FISCAL_POSITIONS.map((position) => [
        position.xmlid,
        position.sequence,
        position.autoApply,
        position.vatRequired,
        position.countryCode,
        position.countryGroupXmlid,
      ]),
    ).toEqual([
      ['account_fiscal_position_template_lt', 10, true, false, 'LT', null],
      ['account_fiscal_position_template_eu', 20, true, true, null, 'account.europe_vat'],
      ['account_fiscal_position_template_b2c_eu', 30, true, false, null, 'account.europe_vat'],
      ['account_fiscal_position_template_out_eu', 40, true, false, null, null],
    ]);
  });

  test('every tax reference resolves inside the bundle', () => {
    const accounts = new Set(LT_ACCOUNTS.map((row) => row.xmlid));
    const taxes = new Set(LT_TAXES.map((row) => row.xmlid));
    const groups = new Set(LT_TAX_GROUPS.map((row) => row.xmlid));
    const positions = new Set(LT_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const row of LT_TAXES) {
      if (row.taxGroupXmlid) expect(groups.has(row.taxGroupXmlid)).toBe(true);
      for (const position of row.fiscalPositionXmlids) {
        expect(positions.has(position)).toBe(true);
      }
      for (const original of row.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('account tag references: l10n_lt ones resolve, account base data stays verbatim', () => {
    const tags = new Set(LT_TAGS.map((row) => row.xmlid));
    const foreign = new Set<string>();
    for (const account of LT_ACCOUNTS) {
      for (const ref of account.tagXmlids) {
        if (!ref.startsWith('l10n_lt.')) {
          foreign.add(ref);
          continue;
        }
        expect(tags.has(ref.slice('l10n_lt.'.length))).toBe(true);
      }
    }
    expect([...foreign]).toEqual(['account.account_tag_financing']);
  });

  test('the 87 account tags are the balance-sheet and P&L structure rows', () => {
    expect(LT_TAGS.every((row) => row.applicability === 'accounts')).toBe(true);
    expect(LT_TAGS.every((row) => row.color === 8)).toBe(true);
    const names = new Map(LT_TAGS.map((row) => [row.xmlid, row.name]));
    expect(names.get('account_account_tag_a_1_1')).toBe('A.1.1. Assets arising from development');
    expect(names.get('account_account_tag_b_4')).toBe('B.4. CASH AND CASH EQUIVALENTS');
    expect(names.get('account_account_tag_6_other_operating_results')).toBe(
      '6. Other operating results',
    );
    expect(new Set(LT_TAGS.map((row) => row.name)).size).toBe(87);
  });

  test('the distinct tax tag names are exactly the repartition tag names', () => {
    const distinct = new Set(
      LT_TAXES.flatMap((row) => row.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...distinct]).toEqual([...LT_TAG_NAMES]);
  });

  test('translated text keeps the Lithuanian columns', () => {
    const account = LT_ACCOUNTS.find((row) => row.xmlid === 'account_account_template_2410');
    expect(account?.name).toEqual({
      en_US: 'Value of Debts from Customers',
      lt_LT: 'Pirkėjų skolų vertė',
    });
    expect(account?.code).toBe('2410');
    expect(account?.accountType).toBe('asset_receivable');
    expect(account?.reconcile).toBe(true);
    expect(LT_TAXES[0]?.name.lt_LT).toBeUndefined();
  });
});
