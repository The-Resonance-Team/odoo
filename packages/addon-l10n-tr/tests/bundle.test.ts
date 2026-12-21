import { describe, expect, test } from 'bun:test';

import {
  TR_ACCOUNTS,
  TR_FISCAL_POSITIONS,
  TR_PROVENANCE,
  TR_TAG_NAMES,
  TR_TAXES,
  TR_TAX_GROUPS,
  trBundleCounts,
  trTaxAccountClosure,
} from '../index';

describe('TR bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('pins every audited count', () => {
    expect(trBundleCounts()).toEqual({
      accounts: 347,
      taxGroups: 14,
      fiscalPositions: 8,
      taxes: 44,
      percentTaxes: 30,
      groupTaxes: 14,
      repartitionLines: 120,
      tagNames: 55,
      filiationLinks: 28,
      alternativeLinks: 14,
      fiscalPositionLinks: 14,
    });
  });

  test('records the provenance of the generated data', () => {
    expect(TR_PROVENANCE.module).toBe('l10n_tr');
    expect(TR_PROVENANCE.template).toBe('tr');
    expect(TR_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(TR_PROVENANCE.sources).toHaveLength(4);
  });

  test('accounts keep code, type, parent and both languages', () => {
    expect(TR_ACCOUNTS).toHaveLength(347);
    expect(TR_ACCOUNTS.filter((account) => account.parentXmlid === null)).toHaveLength(9);
    const tr610 = TR_ACCOUNTS.find((account) => account.xmlid === 'tr610');
    expect(tr610).toMatchObject({
      code: '610',
      accountType: 'income',
      parentXmlid: 'tr61',
      name: { en_US: 'Returns From Sales (-)', tr_TR: 'SATIŞTAN İADELER (-)' },
    });
    const tr150 = TR_ACCOUNTS.find((account) => account.xmlid === 'tr150');
    expect(tr150).toMatchObject({ code: '150', accountType: 'asset_current' });
  });

  test('every account parent resolves inside the bundle', () => {
    const xmlids = new Set(TR_ACCOUNTS.map((account) => account.xmlid));
    for (const account of TR_ACCOUNTS) {
      if (account.parentXmlid !== null) expect(xmlids.has(account.parentXmlid)).toBe(true);
    }
  });

  test('tax groups are the 14 Turkish KDV/withholding/stamp groups', () => {
    expect(TR_TAX_GROUPS).toHaveLength(14);
    expect(TR_TAX_GROUPS.every((group) => group.countryCode === 'TR')).toBe(true);
    expect(TR_TAX_GROUPS.find((group) => group.xmlid === 'tr_tax_group_stamp')).toEqual({
      xmlid: 'tr_tax_group_stamp',
      name: { en_US: 'Stamp Tax', tr_TR: 'Damga Vergisi' },
      countryCode: 'TR',
    });
  });

  test('fiscal positions keep their sequence and Turkish names', () => {
    expect(TR_FISCAL_POSITIONS.map((position) => position.sequence)).toEqual([
      10, 20, 30, 40, 50, 60, 70, 80,
    ]);
    expect(TR_FISCAL_POSITIONS[0]).toEqual({
      xmlid: 'tr_fp_domestic',
      sequence: 10,
      name: { en_US: 'Domestic', tr_TR: 'Yurt İçi' },
      autoApply: false,
      countryCode: 'TR',
    });
  });

  test('percent taxes keep exact decimals and four repartition lines each', () => {
    expect(TR_TAXES).toHaveLength(44);
    expect(TR_TAXES.filter((tax) => tax.amountType === 'percent')).toHaveLength(30);
    for (const tax of TR_TAXES.filter((t) => t.amountType === 'percent')) {
      expect(tax.repartitionLines).toHaveLength(4);
      expect(tax.amount).not.toBeNull();
    }
    const stamp = TR_TAXES.find((tax) => tax.xmlid === 'tr_s_st_0948');
    expect(stamp?.amount).toBe('0.948');
    const sale20 = TR_TAXES.find((tax) => tax.xmlid === 'tr_s_20');
    expect(sale20).toMatchObject({
      amount: '20',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tr_tax_group_kdv_20',
      active: true,
      includeBaseAmount: false,
      priceIncludeOverride: null,
    });
  });

  test('group taxes carry children as a filiation and no repartition of their own', () => {
    const groups = TR_TAXES.filter((tax) => tax.amountType === 'group');
    expect(groups).toHaveLength(14);
    for (const tax of groups) {
      expect(tax.amount).toBeNull();
      expect(tax.repartitionLines).toHaveLength(0);
      expect(tax.childrenTaxXmlids.length).toBeGreaterThan(0);
    }
    expect(TR_TAXES.find((tax) => tax.xmlid === 'tr_s_wh_20_2_10')).toMatchObject({
      childrenTaxXmlids: ['tr_wh_20_2_10', 'tr_s_20'],
      originalTaxXmlids: ['tr_s_20'],
      fiscalPositionXmlids: ['tr_fp_wh_2_10'],
    });
  });

  test('every tax reference resolves inside the bundle', () => {
    const taxXmlids = new Set(TR_TAXES.map((tax) => tax.xmlid));
    const groupXmlids = new Set(TR_TAX_GROUPS.map((group) => group.xmlid));
    const fpXmlids = new Set(TR_FISCAL_POSITIONS.map((position) => position.xmlid));
    const accountXmlids = new Set(TR_ACCOUNTS.map((account) => account.xmlid));
    for (const tax of TR_TAXES) {
      for (const child of tax.childrenTaxXmlids) expect(taxXmlids.has(child)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(fpXmlids.has(fp)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('tag names are the distinct repartition tags, in first-seen order', () => {
    expect(TR_TAG_NAMES).toHaveLength(55);
    expect(new Set(TR_TAG_NAMES).size).toBe(55);
    const seen: string[] = [];
    for (const tax of TR_TAXES) {
      for (const line of tax.repartitionLines) {
        for (const tag of line.tagNames) if (!seen.includes(tag)) seen.push(tag);
      }
    }
    expect(TR_TAG_NAMES).toEqual(seen);
  });

  test('the tax account closure is the referenced accounts plus all ancestors', () => {
    const closure = trTaxAccountClosure();
    const referenced = new Set(
      TR_TAXES.flatMap((tax) =>
        tax.repartitionLines.flatMap((line) => (line.accountXmlid ? [line.accountXmlid] : [])),
      ),
    );
    expect(referenced.size).toBe(9);
    for (const xmlid of referenced) expect(closure.some((row) => row.xmlid === xmlid)).toBe(true);
    const positions = new Map(closure.map((row, index) => [row.xmlid, index]));
    for (const row of closure) {
      if (row.parentXmlid)
        expect(positions.get(row.parentXmlid)!).toBeLessThan(positions.get(row.xmlid)!);
    }
    // Exactly the ancestors of the referenced accounts, nothing extra.
    const byXmlid = new Map(TR_ACCOUNTS.map((account) => [account.xmlid, account]));
    const expected = new Set<string>();
    for (const xmlid of referenced) {
      let current: string | null = xmlid;
      while (current) {
        expected.add(current);
        current = byXmlid.get(current)?.parentXmlid ?? null;
      }
    }
    expect([...closure.map((row) => row.xmlid)].sort()).toEqual([...expected].sort());
  });
});
