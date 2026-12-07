import { describe, expect, test } from 'bun:test';

import { US_FISCAL_POSITIONS, US_TAXES, US_TAX_GROUPS } from '@odoo/addon-l10n-us';

import vector from './vectors/odoo-us.json';

/**
 * Differential against real Odoo 20 (l10n_us_account installed, the `us`
 * chart loaded). Recapture with scripts/capture-l10n.sh us; never
 * hand-edit the vector. A tax with no group gets the first group of the
 * country (_compute_tax_group_id, account_tax.py:289-301).
 */
const odooTaxes = new Map(vector.taxes.map((t) => [t.xmlid, t]));
const bundleTaxes = new Map(US_TAXES.map((t) => [t.xmlid, t]));
const firstGroup = US_TAX_GROUPS[0]!.xmlid;

describe('US differential against Odoo 20 (odoo-us.json)', () => {
  test('the vector was captured from the pinned commit', () => {
    expect(vector.meta.odooCommit).toBe('67611077d3eee3553491e6e6a8afe5d538dbeb7b');
    expect(vector.company).toEqual({ chartTemplate: 'us', countryCode: 'US' });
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
      expect([...(odoo.fiscalPositions as string[])].sort()).toEqual(
        [...bundle.fiscalPositionXmlids].sort(),
      );
      expect(odoo.repartitionLines).toHaveLength(bundle.repartitionLines.length);
      for (const [i, line] of odoo.repartitionLines.entries()) {
        const expected = bundle.repartitionLines[i]!;
        expect(line.repartitionType).toBe(expected.repartitionType);
        expect(line.documentType).toBe(expected.documentType);
        expect(Number(line.factorPercent)).toBe(Number(expected.factorPercent));
        expect(line.account).toBe(expected.accountXmlid);
        expect(line.tags).toEqual([]);
        const expectedClosing =
          expected.useInTaxClosing ?? (line.repartitionType === 'tax' && line.account !== null);
        expect(line.useInTaxClosing).toBe(expectedClosing);
      }
    });
  }

  test('tax groups match Odoo', () => {
    const odoo = new Map(vector.taxGroups.map((g) => [g.xmlid, g]));
    for (const group of US_TAX_GROUPS) {
      const row = odoo.get(group.xmlid)!;
      expect<string | null>(row.name).toBe(group.name.en_US ?? null);
      expect(row.countryCode).toBe(group.countryCode);
    }
  });

  test('fiscal positions match Odoo', () => {
    const odoo = new Map(vector.fiscalPositions.map((f) => [f.xmlid, f]));
    for (const fp of US_FISCAL_POSITIONS) {
      const row = odoo.get(fp.xmlid)!;
      expect<string | null>(row.name).toBe(fp.name.en_US ?? null);
      expect<number | null>(row.sequence).toBe(fp.sequence);
      expect(row.autoApply).toBe(fp.autoApply);
      expect(row.vatRequired).toBe(fp.vatRequired);
    }
  });
});
