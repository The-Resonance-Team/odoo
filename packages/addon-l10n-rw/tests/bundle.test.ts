import { describe, expect, test } from 'bun:test';

import {
  RW_ACCOUNTS,
  RW_BUNDLE_COUNTS,
  RW_FISCAL_POSITIONS,
  RW_PROVENANCE,
  RW_TAG_NAMES,
  RW_TAXES,
  RW_TAX_GROUPS,
  type RwTaxBundleRow,
} from '@odoo/addon-l10n-rw';

const tax = (xmlid: string): RwTaxBundleRow => {
  const found = RW_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('RW bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('provenance names the module, template and commit', () => {
    expect(RW_PROVENANCE.module).toBe('l10n_rw');
    expect(RW_PROVENANCE.template).toBe('rw');
    expect(RW_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(RW_PROVENANCE.sources).toHaveLength(4);
  });

  test('counts: 164 accounts, 2 groups, 2 positions, 9 taxes, 36 lines, 9 tags', () => {
    expect(RW_BUNDLE_COUNTS).toEqual({
      accountRows: 164,
      taxGroups: 2,
      fiscalPositions: 2,
      taxes: 9,
      percentTaxes: 9,
      groupTaxes: 0,
      repartitionLines: 36,
      tagOccurrences: 18,
      distinctTagNames: 9,
      fiscalPositionLinks: 9,
      originalTaxLinks: 2,
    });
    expect(RW_ACCOUNTS).toHaveLength(164);
    expect(RW_TAX_GROUPS).toHaveLength(2);
    expect(RW_FISCAL_POSITIONS).toHaveLength(2);
    expect(RW_TAXES).toHaveLength(9);
    expect(RW_TAG_NAMES).toHaveLength(9);
  });

  test('accounts keep code, type, reconcile and non_trade', () => {
    expect(RW_ACCOUNTS[0]).toEqual({
      xmlid: 'rw_102',
      name: { en_US: 'Cash Equivalents' },
      code: '102',
      accountType: 'asset_cash',
      reconcile: false,
      nonTrade: null,
    });
    expect(RW_ACCOUNTS.find((row) => row.xmlid === 'rw_190')).toMatchObject({
      code: '190',
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(RW_ACCOUNTS.find((row) => row.xmlid === 'rw_311')).toMatchObject({
      code: '311',
      accountType: 'liability_payable',
      reconcile: true,
    });
    expect(RW_ACCOUNTS.find((row) => row.xmlid === 'rw_155')).toMatchObject({
      name: { en_US: 'Trade receivables (PoS)' },
      accountType: 'asset_receivable',
    });
    expect(RW_ACCOUNTS.at(-1)?.xmlid).toBe('rw_690');
    expect(new Set(RW_ACCOUNTS.map((row) => row.xmlid)).size).toBe(164);
    expect(new Set(RW_ACCOUNTS.map((row) => row.code)).size).toBe(164);
  });

  test('tax groups are the 0% and 18% VAT groups of Rwanda', () => {
    expect(RW_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_vat_0', name: { en_US: 'VAT 0%' }, countryCode: 'RW' },
      { xmlid: 'tax_group_vat_18', name: { en_US: 'VAT 18%' }, countryCode: 'RW' },
    ]);
  });

  test('fiscal positions keep sequence, auto_apply and vat_required', () => {
    expect(RW_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_rw_national',
        name: { en_US: 'National B2B' },
        sequence: 2,
        autoApply: true,
        vatRequired: true,
        countryCode: 'RW',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_rw_international',
        name: { en_US: 'International' },
        sequence: 3,
        autoApply: true,
        vatRequired: false,
        countryCode: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('taxes keep the CSV sequence 1..9', () => {
    expect(RW_TAXES.map((row) => row.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(RW_TAXES.map((row) => row.xmlid)).toEqual([
      'VAT_S_IN_RW_18',
      'VAT_S_exempt_O',
      'VAT_S_IN_O',
      'VAT_S_EXPORT',
      'VAT_S_reverse_O',
      'VAT_P_IMPORT',
      'VAT_P_IN_RW_0',
      'VAT_P_IN_RW_18',
      'VAT_P_reverse_18',
    ]);
  });

  test('every tax has 4 repartition lines: base and tax for invoice and refund', () => {
    for (const row of RW_TAXES) {
      expect(
        row.repartitionLines.map((line) => `${line.repartitionType}:${line.documentType}`),
      ).toEqual(['base:invoice', 'tax:invoice', 'base:refund', 'tax:refund']);
      expect(row.repartitionLines.every((line) => line.factorPercent === '100')).toBe(true);
    }
  });

  test('the 18% sale tax keeps its tags and tax account on both documents', () => {
    const sale = tax('VAT_S_IN_RW_18');
    expect(sale).toMatchObject({
      name: { en_US: '18%' },
      description: { en_US: 'Local 18% sales' },
      invoiceLabel: { en_US: 'Local 18% sales' },
      amount: '18.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_vat_18',
      fiscalPositionXmlids: ['fiscal_position_rw_national'],
      originalTaxXmlids: [],
      includeBaseAmount: false,
    });
    expect(sale.repartitionLines.map((line) => [line.tagNames, line.accountXmlid])).toEqual([
      [['5.base'], null],
      [['35.tax'], 'rw_307'],
      [['5.base'], null],
      [['35.tax'], 'rw_307'],
    ]);
  });

  test('export and import taxes keep their original_tax_ids links', () => {
    expect(tax('VAT_S_EXPORT').originalTaxXmlids).toEqual(['VAT_S_IN_RW_18']);
    expect(tax('VAT_P_IMPORT').originalTaxXmlids).toEqual(['VAT_P_IN_RW_18']);
    const linked = RW_TAXES.filter((row) => row.originalTaxXmlids.length > 0);
    expect(linked.map((row) => row.xmlid)).toEqual(['VAT_S_EXPORT', 'VAT_P_IMPORT']);
  });

  test('preserves the source oddities verbatim', () => {
    // Import 18% and the 18% reverse charge sit in the 0% tax group.
    expect(tax('VAT_P_IMPORT').taxGroupXmlid).toBe('tax_group_vat_0');
    expect(tax('VAT_P_reverse_18').taxGroupXmlid).toBe('tax_group_vat_0');
    // The 18% purchase tax's description says 0%, and the reverse-charge
    // invoice label says 0% while its name says 18% R C.
    expect(tax('VAT_P_IN_RW_18')).toMatchObject({
      name: { en_US: '18%' },
      description: { en_US: 'Local 0% purchases' },
    });
    expect(tax('VAT_P_reverse_18')).toMatchObject({
      name: { en_US: '18% R C' },
      description: { en_US: 'Reverse charge 18%' },
      invoiceLabel: { en_US: 'Reverse charge 0%' },
    });
    // The 0% purchase tax carries no tag and no account.
    const zeroPurchase = tax('VAT_P_IN_RW_0');
    expect(
      zeroPurchase.repartitionLines.every(
        (line) => line.tagNames.length === 0 && line.accountXmlid === null,
      ),
    ).toBe(true);
  });

  test('every reference in the bundle resolves inside it', () => {
    const accountXmlids = new Set(RW_ACCOUNTS.map((row) => row.xmlid));
    const groupXmlids = new Set(RW_TAX_GROUPS.map((row) => row.xmlid));
    const positionXmlids = new Set(RW_FISCAL_POSITIONS.map((row) => row.xmlid));
    const taxXmlids = new Set(RW_TAXES.map((row) => row.xmlid));
    for (const row of RW_TAXES) {
      if (row.taxGroupXmlid) expect(groupXmlids.has(row.taxGroupXmlid)).toBe(true);
      for (const position of row.fiscalPositionXmlids) {
        expect(positionXmlids.has(position)).toBe(true);
      }
      for (const originalTaxXmlid of row.originalTaxXmlids) {
        expect(taxXmlids.has(originalTaxXmlid)).toBe(true);
      }
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('RW_TAG_NAMES is exactly the sorted distinct repartition tag set', () => {
    const distinct = [
      ...new Set(RW_TAXES.flatMap((row) => row.repartitionLines.flatMap((line) => line.tagNames))),
    ].sort();
    expect([...RW_TAG_NAMES]).toEqual(distinct);
    expect(distinct).toEqual([
      '10.base',
      '15.base',
      '20.base',
      '35.tax',
      '40.base',
      '5.base',
      '50.tax',
      '55.tax',
      '65.tax',
    ]);
  });
});
