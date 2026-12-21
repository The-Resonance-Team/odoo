import { describe, expect, test } from 'bun:test';

import {
  PH_ACCOUNTS,
  PH_CAS_TAX_GROUP_XMLIDS,
  PH_FISCAL_POSITIONS,
  PH_TAXES,
  PH_TAX_GROUPS,
} from '@odoo/addon-l10n-ph';

describe('PH bundle fidelity (pinned Odoo 20 l10n_ph data/template)', () => {
  test('counts: 166 accounts, 7 groups, 5 positions, 99 taxes, 364 repartition lines', () => {
    expect(PH_ACCOUNTS).toHaveLength(166);
    expect(PH_TAX_GROUPS).toHaveLength(7);
    expect(PH_FISCAL_POSITIONS).toHaveLength(5);
    expect(PH_TAXES).toHaveLength(99);
    expect(PH_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(88);
    expect(PH_TAXES.filter((t) => t.amountType === 'group')).toHaveLength(11);
    expect(PH_TAXES.flatMap((t) => t.repartitionLines)).toHaveLength(364);
    expect(PH_TAXES.filter((t) => t.active === false)).toHaveLength(28);
  });

  test('every tax group of the CAS invoice exists', () => {
    const groups = new Set(PH_TAX_GROUPS.map((group) => group.xmlid));
    for (const xmlid of Object.values(PH_CAS_TAX_GROUP_XMLIDS)) {
      expect(groups.has(xmlid), xmlid).toBe(true);
    }
  });

  test('every reference resolves inside the bundle', () => {
    const accountXmlids = new Set(PH_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(PH_TAXES.map((row) => row.xmlid));
    const groupXmlids = new Set(PH_TAX_GROUPS.map((row) => row.xmlid));
    const positionXmlids = new Set(PH_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const tax of PH_TAXES) {
      expect(tax.taxGroupXmlid === null || groupXmlids.has(tax.taxGroupXmlid), tax.xmlid).toBe(
        true,
      );
      for (const xmlid of tax.childrenTaxXmlids) expect(taxXmlids.has(xmlid), xmlid).toBe(true);
      for (const xmlid of tax.originalTaxXmlids) expect(taxXmlids.has(xmlid), xmlid).toBe(true);
      for (const xmlid of tax.fiscalPositionXmlids)
        expect(positionXmlids.has(xmlid), xmlid).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid)
          expect(accountXmlids.has(line.accountXmlid), line.accountXmlid).toBe(true);
      }
    }
  });

  test('account codes and tax xmlids are unique', () => {
    expect(new Set(PH_ACCOUNTS.map((row) => row.code)).size).toBe(PH_ACCOUNTS.length);
    expect(new Set(PH_TAXES.map((row) => row.xmlid)).size).toBe(PH_TAXES.length);
  });

  test('group taxes carry children and no repartition lines of their own', () => {
    for (const tax of PH_TAXES.filter((t) => t.amountType === 'group')) {
      expect(tax.childrenTaxXmlids.length).toBeGreaterThan(0);
      expect(tax.repartitionLines).toHaveLength(0);
    }
  });

  test('leaf repartitions: 82 taxes with 4 lines, 6 percentage taxes with 6', () => {
    const counts: Record<number, number> = {};
    for (const tax of PH_TAXES.filter((t) => t.amountType === 'percent')) {
      counts[tax.repartitionLines.length] = (counts[tax.repartitionLines.length] ?? 0) + 1;
      for (const documentType of ['invoice', 'refund']) {
        const types = tax.repartitionLines
          .filter((l) => l.documentType === documentType)
          .map((l) => l.repartitionType);
        expect(types[0], tax.xmlid).toBe('base');
        expect(
          types.slice(1).every((type) => type === 'tax'),
          tax.xmlid,
        ).toBe(true);
      }
    }
    expect(counts).toEqual({ 4: 82, 6: 6 });
  });
});
