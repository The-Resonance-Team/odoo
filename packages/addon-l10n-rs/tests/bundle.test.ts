import { describe, expect, test } from 'bun:test';

import {
  RS_ACCOUNTS,
  RS_COUNTS,
  RS_FISCAL_POSITIONS,
  RS_PROVENANCE,
  RS_TAG_NAMES,
  RS_TAXES,
  RS_TAX_GROUPS,
  type RsAccountBundleRow,
  type RsTaxBundleRow,
} from '@odoo/addon-l10n-rs';

const account = (xmlid: string): RsAccountBundleRow => {
  const row = RS_ACCOUNTS.find((r) => r.xmlid === xmlid);
  if (!row) throw new Error(`missing account ${xmlid}`);
  return row;
};
const tax = (xmlid: string): RsTaxBundleRow => {
  const row = RS_TAXES.find((r) => r.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

describe('RS bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 420 accounts, 4 groups, 2 positions, 13 taxes, 52 lines, 12 tags', () => {
    expect(RS_ACCOUNTS).toHaveLength(420);
    expect(RS_TAX_GROUPS).toHaveLength(4);
    expect(RS_FISCAL_POSITIONS).toHaveLength(2);
    expect(RS_TAXES).toHaveLength(13);
    expect(RS_TAXES.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(52);
    expect(RS_TAG_NAMES).toHaveLength(12);
    expect(RS_COUNTS.accounts).toBe(420);
    expect(RS_COUNTS.fiscalPositionAccountMappings).toBe(1);
    expect(RS_COUNTS.fiscalPositionTaxLinks).toBe(13);
  });

  test('every xmlid is unique', () => {
    const unique = (values: readonly string[]): number => new Set(values).size;
    expect(unique(RS_ACCOUNTS.map((r) => r.xmlid))).toBe(RS_ACCOUNTS.length);
    expect(unique(RS_TAX_GROUPS.map((r) => r.xmlid))).toBe(RS_TAX_GROUPS.length);
    expect(unique(RS_FISCAL_POSITIONS.map((r) => r.xmlid))).toBe(RS_FISCAL_POSITIONS.length);
    expect(unique(RS_TAXES.map((r) => r.xmlid))).toBe(RS_TAXES.length);
  });

  test('account rows keep the CSV values', () => {
    expect(account('rs_000')).toMatchObject({
      code: '000',
      accountType: 'asset_non_current',
      reconcile: false,
      nonTrade: null,
      parentXmlid: null,
      name: {
        en_US: 'Subscribed shares unpaid',
        sr_Latn: 'Upisane a neuplaćene akcije',
      },
    });
    expect(account('rs_204')).toMatchObject({
      code: '204',
      accountType: 'asset_receivable',
      reconcile: true,
      name: { en_US: 'Trade receivables - domestic third party' },
    });
    expect(account('rs_279')).toMatchObject({
      code: '279',
      reconcile: true,
      nonTrade: true,
    });
    expect(account('rs_435')).toMatchObject({ code: '435', accountType: 'liability_payable' });
    expect(RS_ACCOUNTS.every((r) => r.tagXmlids.length === 0)).toBe(true);
  });

  test('tax groups keep the CSV names and the RS country', () => {
    expect(RS_TAX_GROUPS.map((g) => g.xmlid)).toEqual([
      'tax_group_vat_20',
      'tax_group_vat_10',
      'tax_group_vat_0',
      'tax_group_vat_compensation',
    ]);
    expect(RS_TAX_GROUPS.every((g) => g.countryCode === 'RS')).toBe(true);
    expect(RS_TAX_GROUPS[1]).toEqual({
      xmlid: 'tax_group_vat_10',
      name: { en_US: 'Specific VAT rate 10%', sr_Latn: 'Opšta stopa PDV-a 10%' },
      countryCode: 'RS',
    });
  });

  test('tax rows keep amounts, groups, fiscal positions and repartition lines', () => {
    const vat20 = tax('rs_sale_vat_20');
    expect(vat20).toMatchObject({
      sequence: 10,
      amount: '20.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      active: true,
      taxGroupXmlid: 'tax_group_vat_20',
      fiscalPositionXmlids: ['fiscal_position_template_domestic'],
      originalTaxXmlids: [],
      name: { en_US: '20%' },
      invoiceLabel: { en_US: 'VAT 20%' },
    });
    expect(vat20.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['003'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['103'],
        accountXmlid: 'rs_470',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: [],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['103'],
        accountXmlid: 'rs_470',
      },
    ]);
    expect(tax('rs_sale_vat_0').originalTaxXmlids).toEqual(['rs_sale_vat_20', 'rs_sale_vat_10']);
    expect(tax('rs_purchase_vat_0').originalTaxXmlids).toEqual([
      'rs_purchase_vat_20',
      'rs_purchase_vat_10',
    ]);
    // Data quirk kept from the source: the 20% import tax uses the 10% group.
    expect(tax('rs_purchase_import_vat_20').taxGroupXmlid).toBe('tax_group_vat_10');
    expect(tax('rs_purchase_import_vat_20').amount).toBe('20.0');
    expect(tax('rs_purchase_farmer_deductible_vat_8').repartitionLines[1]?.accountXmlid).toBe(
      'rs_278',
    );
    expect(RS_TAXES.every((t) => t.amountType === 'percent')).toBe(true);
  });

  test('the fiscal-position continuation row maps rs_604 to rs_605 on the foreign position', () => {
    expect(RS_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_domestic',
        sequence: 1,
        // The CSV spells it with a combining acute (c + U+0301), kept verbatim.
        name: { en_US: 'Domestic Customer', sr_Latn: 'Domac\u0301i kupac' },
        autoApply: true,
        countryCode: 'RS',
        accountMappings: [],
      },
      {
        xmlid: 'fiscal_position_template_foreign',
        sequence: 2,
        name: { en_US: 'Foreign Customer', sr_Latn: 'Strani kupac' },
        autoApply: true,
        countryCode: null,
        accountMappings: [{ sourceAccountXmlid: 'rs_604', destinationAccountXmlid: 'rs_605' }],
      },
    ]);
  });

  test('the tag names are the distinct tag_ids of the tax CSVs', () => {
    const fromTaxes = new Set(
      RS_TAXES.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames)),
    );
    expect(new Set(RS_TAG_NAMES)).toEqual(fromTaxes);
    expect([...RS_TAG_NAMES].sort()).toEqual([
      '001',
      '002',
      '003',
      '004',
      '006',
      '007',
      '008',
      '103',
      '104',
      '106',
      '107',
      '108',
    ]);
  });

  test('provenance names the pinned commit', () => {
    expect(RS_PROVENANCE).toMatchObject({
      module: 'l10n_rs',
      template: 'rs',
      odooCommit: '67611077d3ee',
    });
  });
});
