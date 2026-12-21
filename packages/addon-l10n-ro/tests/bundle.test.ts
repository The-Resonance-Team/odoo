import { describe, expect, test } from 'bun:test';

import {
  RO_ACCOUNTS,
  RO_COUNTS,
  RO_FISCAL_POSITIONS,
  RO_TAG_NAMES,
  RO_TAXES,
  RO_TAX_GROUPS,
  type RoTaxBundleRow,
} from '@odoo/addon-l10n-ro';

const accountIds = new Set(RO_ACCOUNTS.map((account) => account.xmlid));
const taxIds = new Set(RO_TAXES.map((tax) => tax.xmlid));
const groupIds = new Set(RO_TAX_GROUPS.map((group) => group.xmlid));
const positionIds = new Set(RO_FISCAL_POSITIONS.map((position) => position.xmlid));
const tax = (xmlid: string): RoTaxBundleRow => {
  const found = RO_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('RO chart/tax bundle (pinned odoo-old 67611077d3ee)', () => {
  test('pins the audited counts', () => {
    expect(RO_COUNTS).toEqual({
      accountRows: 579,
      taxGroups: 18,
      fiscalPositions: 9,
      taxes: 75,
      percentTaxes: 75,
      groupTaxes: 0,
      repartitionLines: 340,
      tagNames: 41,
      alternativeLinks: 168,
      fiscalPositionLinks: 109,
    });
    expect(RO_ACCOUNTS).toHaveLength(579);
    expect(RO_TAX_GROUPS).toHaveLength(18);
    expect(RO_FISCAL_POSITIONS).toHaveLength(9);
    expect(RO_TAXES).toHaveLength(75);
    expect(RO_TAG_NAMES).toHaveLength(41);
  });

  test('account xmlids and codes are unique', () => {
    expect(accountIds.size).toBe(RO_ACCOUNTS.length);
    expect(new Set(RO_ACCOUNTS.map((account) => account.code)).size).toBe(RO_ACCOUNTS.length);
  });

  test('account rows keep the CSV values', () => {
    expect(RO_ACCOUNTS.find((account) => account.xmlid === 'pcg_1011')).toEqual({
      xmlid: 'pcg_1011',
      name: { en_US: 'Unpaid subscribed capital', ro_RO: 'Capital subscris nevărsat' },
      code: '1011',
      accountType: 'equity',
      reconcile: false,
      nonTrade: null,
    });
    // The three ro_pcg_* rows are the only accounts not named pcg_*.
    expect(RO_ACCOUNTS.filter((account) => account.xmlid.startsWith('ro_pcg_'))).toHaveLength(3);
    // non_trade is only set where the CSV says True; empty means the Odoo default.
    expect(RO_ACCOUNTS.filter((account) => account.nonTrade === null).length).toBeGreaterThan(0);
  });

  test('tax groups all declare the RO country', () => {
    for (const group of RO_TAX_GROUPS) expect(group.countryCode).toBe('RO');
    expect(RO_TAX_GROUPS.find((group) => group.xmlid === 'tax_group_tva_21')).toEqual({
      xmlid: 'tax_group_tva_21',
      name: { en_US: 'VAT 21%', ro_RO: 'TVA 21%' },
      countryCode: 'RO',
    });
  });

  test('fiscal positions keep sequence, flags and country group', () => {
    expect(RO_FISCAL_POSITIONS.map((position) => position.sequence)).toEqual([
      10, 12, 13, 14, 15, 16, 17, 18, 19,
    ]);
    expect(
      RO_FISCAL_POSITIONS.find((position) => position.xmlid === 'fiscal_position_template_1'),
    ).toEqual({
      xmlid: 'fiscal_position_template_1',
      sequence: 10,
      name: { en_US: 'National Regime (VAT)', ro_RO: 'Regimul național (TVA)' },
      autoApply: true,
      vatRequired: false,
      countryCode: 'RO',
      countryGroupXmlid: null,
    });
    const intraCommunity = RO_FISCAL_POSITIONS.find(
      (position) => position.xmlid === 'fiscal_position_template_3',
    );
    expect(intraCommunity?.countryCode).toBeNull();
    expect(intraCommunity?.countryGroupXmlid).toBe('account.europe_vat');
    expect(intraCommunity?.autoApply).toBe(true);
    expect(intraCommunity?.vatRequired).toBe(true);
  });

  test('tax rows keep the CSV values and every reference resolves', () => {
    expect(tax('tvac_21')).toMatchObject({
      name: { en_US: '21% G' },
      description: { en_US: 'VAT collected 21% Goods', ro_RO: 'TVA colectat 21% Produse' },
      amount: '21.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      active: true,
      taxGroupXmlid: 'tax_group_tva_21',
      includeBaseAmount: false,
    });
    expect(tax('tvad_21').typeTaxUse).toBe('purchase');
    // Two reverse-charge taxes carry no tax group in the CSV.
    expect(RO_TAXES.filter((row) => row.taxGroupXmlid === null).map((row) => row.xmlid)).toEqual([
      'tvati_intrab',
      'tvati_intras',
    ]);
    for (const row of RO_TAXES) {
      expect(row.amountType).toBe('percent');
      if (row.taxGroupXmlid !== null) expect(groupIds.has(row.taxGroupXmlid)).toBe(true);
      for (const child of row.originalTaxXmlids) expect(taxIds.has(child)).toBe(true);
      for (const position of row.fiscalPositionXmlids) expect(positionIds.has(position)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountIds.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('repartition lines keep Odoo order and tags', () => {
    expect(tax('tvac_00').repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['14 - TAX BASE'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: [],
        accountXmlid: null,
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['14 - TAX BASE'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: [],
        accountXmlid: null,
      },
    ]);
    // tvac_21 (21%) carries the 09 tags: the source data, not a typo to fix.
    expect(tax('tvac_21').repartitionLines.map((line) => line.tagNames)).toEqual([
      ['09 - TAX BASE'],
      ['09 - VAT'],
      ['09 - TAX BASE'],
      ['09 - VAT'],
    ]);
    expect(tax('tvac_21').repartitionLines[1]?.accountXmlid).toBe('pcg_4427');
    expect(tax('tvad_21').repartitionLines[1]?.accountXmlid).toBe('pcg_4426');
  });

  test('tag names are the distinct repartition tags in first-seen order', () => {
    const seen: string[] = [];
    for (const row of RO_TAXES) {
      for (const line of row.repartitionLines) {
        for (const tag of line.tagNames) if (!seen.includes(tag)) seen.push(tag);
      }
    }
    expect(seen).toEqual([...RO_TAG_NAMES]);
    expect(RO_TAG_NAMES[0]).toBe('14 - TAX BASE');
  });

  test('inactive taxes and cash-basis taxes are kept, not filtered', () => {
    expect(RO_TAXES.filter((row) => !row.active)).toHaveLength(30);
    expect(RO_TAXES.filter((row) => row.taxExigibility === 'on_payment')).toHaveLength(11);
    expect(tax('tvaic_21').cashBasisTransitionAccountXmlid).not.toBeNull();
  });

  test('replacing taxes list their originals', () => {
    expect(tax('tvaic_00').originalTaxXmlids).toEqual(['tvac_00', 'tvac_00_s']);
    expect(tax('tvac_00').originalTaxXmlids).toEqual([]);
  });
});
