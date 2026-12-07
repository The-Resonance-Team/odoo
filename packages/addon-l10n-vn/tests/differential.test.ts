import { describe, expect, test } from 'bun:test';

import { VN_TAXES, VN_TAX_GROUPS } from '@odoo/addon-l10n-vn';

import vector from './vectors/odoo-vn.json';

/**
 * Differential against real Odoo 20 (l10n_vn installed, the `vn` chart
 * loaded). Recapture with scripts/capture-l10n.sh vn; never hand-edit the
 * vector. A tax whose template has no repartition lines gets Odoo's four
 * default lines (account_tax.py:458-473); a tax with no group gets the
 * first group of the country (_compute_tax_group_id, account_tax.py:289-301).
 */
const odooTaxes = new Map(vector.taxes.map((t) => [t.xmlid, t]));
const bundleTaxes = new Map(VN_TAXES.map((t) => [t.xmlid, t]));
const firstGroup = VN_TAX_GROUPS[0]!.xmlid;

describe('VN differential against Odoo 20 (odoo-vn.json)', () => {
  test('the vector was captured from the pinned commit', () => {
    expect(vector.meta.odooCommit).toBe('67611077d3eee3553491e6e6a8afe5d538dbeb7b');
    expect(vector.company).toMatchObject({ chartTemplate: 'vn', countryCode: 'VN' });
  });

  test('the same taxes exist in Odoo and the bundle', () => {
    expect([...odooTaxes.keys()].sort()).toEqual([...bundleTaxes.keys()].sort());
  });

  for (const [xmlid, odoo] of [...odooTaxes.entries()].sort()) {
    test(`tax ${xmlid} matches Odoo`, () => {
      const bundle = bundleTaxes.get(xmlid)!;
      expect<string | null>(odoo.name).toBe(bundle.name.en_US ?? null);
      expect(Number(odoo.amount)).toBe(Number(bundle.amount ?? '0'));
      expect(odoo.amountType).toBe(bundle.amountType);
      expect(odoo.typeTaxUse).toBe(bundle.typeTaxUse);
      expect(odoo.active).toBe(true);
      expect(odoo.taxGroup).toBe(bundle.taxGroupXmlid ?? firstGroup);
      expect([...(odoo.children as string[])].sort()).toEqual([...bundle.childrenTaxXmlids].sort());
      if (bundle.repartitionLines.length === 0) {
        // Odoo's defaults: base/tax for invoice and refund, factor 100, no tag, no account.
        expect(odoo.repartitionLines.map((l) => [l.repartitionType, l.documentType])).toEqual([
          ['base', 'invoice'],
          ['tax', 'invoice'],
          ['base', 'refund'],
          ['tax', 'refund'],
        ]);
        for (const line of odoo.repartitionLines) {
          expect(Number(line.factorPercent)).toBe(100);
          expect(line.account).toBeNull();
          expect(line.tags).toEqual([]);
          expect(line.useInTaxClosing).toBe(false);
        }
        return;
      }
      expect(odoo.repartitionLines).toHaveLength(bundle.repartitionLines.length);
      for (const [i, line] of odoo.repartitionLines.entries()) {
        const expected = bundle.repartitionLines[i]!;
        expect(line.repartitionType).toBe(expected.repartitionType);
        expect(line.documentType).toBe(expected.documentType);
        // The VN bundle does not carry factor_percent; the loader writes Odoo's default 100,
        // which this vector confirms for every line.
        expect(Number(line.factorPercent)).toBe(100);
        expect(line.account).toBe(expected.accountXmlid);
        expect([...(line.tags as string[])].sort()).toEqual([...expected.tagNames].sort());
        const expectedClosing = line.repartitionType === 'tax' && line.account !== null;
        expect(line.useInTaxClosing).toBe(expectedClosing);
      }
    });
  }
});
