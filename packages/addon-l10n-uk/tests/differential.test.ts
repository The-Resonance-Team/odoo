import { describe, expect, test } from 'bun:test';

import { UK_FISCAL_POSITIONS, UK_TAXES, UK_TAX_GROUPS } from '@odoo/addon-l10n-uk';

import vector from './vectors/odoo-uk.json';

/**
 * Differential against real Odoo 20 (l10n_uk installed, chart loaded).
 * Recapture with scripts/capture-l10n.sh uk; never hand-edit the vector.
 * The vector records Odoo's loaded records; the bundle must agree on every
 * field the loader writes. Odoo's stored use_in_tax_closing is compared to
 * the bundle's explicit value where present, and otherwise to the computed
 * rule (tax line with a non income/expense account).
 */
const odooTaxes = new Map(vector.taxes.map((t) => [t.xmlid, t]));
const bundleTaxes = new Map(UK_TAXES.map((t) => [t.xmlid, t]));

describe('UK differential against Odoo 20 (odoo-uk.json)', () => {
  test('the vector was captured from the pinned commit', () => {
    expect(vector.meta.odooCommit).toBe('67611077d3eee3553491e6e6a8afe5d538dbeb7b');
    expect(vector.meta.template).toBe('uk');
    expect(vector.company).toEqual({ chartTemplate: 'uk', countryCode: 'GB' });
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
      expect(odoo.taxScope).toBe(bundle.taxScope);
      expect(odoo.sequence).toBe(bundle.sequence);
      expect(odoo.active).toBe(bundle.active);
      expect<string | null>(odoo.taxGroup).toBe(bundle.taxGroupXmlid);
      expect<string | null>(odoo.invoiceLabel).toBe(bundle.invoiceLabel?.en_US ?? null);
      expect(odoo.includeBaseAmount).toBe(bundle.includeBaseAmount);
      expect([...(odoo.children as string[])].sort()).toEqual([...bundle.childrenTaxXmlids].sort());
      expect([...(odoo.originals as string[])].sort()).toEqual(
        [...bundle.originalTaxXmlids].sort(),
      );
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
        expect([...(line.tags as string[])].sort()).toEqual([...expected.tagNames].sort());
        const expectedClosing =
          expected.useInTaxClosing ?? (line.repartitionType === 'tax' && line.account !== null);
        expect(line.useInTaxClosing).toBe(expectedClosing);
      }
    });
  }

  test('tax groups match Odoo', () => {
    const odoo = new Map(vector.taxGroups.map((g) => [g.xmlid, g]));
    for (const group of UK_TAX_GROUPS) {
      const row = odoo.get(group.xmlid)!;
      expect<string | null>(row.name).toBe(group.name.en_US ?? null);
      expect(row.countryCode).toBe(group.countryCode);
      expect<string | null>(row.precedingSubtotal).toBe(group.precedingSubtotal?.en_US ?? null);
    }
  });

  test('fiscal positions match Odoo', () => {
    const odoo = new Map(vector.fiscalPositions.map((f) => [f.xmlid, f]));
    for (const fp of UK_FISCAL_POSITIONS) {
      const row = odoo.get(fp.xmlid)!;
      expect<string | null>(row.name).toBe(fp.name.en_US ?? null);
      expect(row.sequence).toBe(fp.sequence);
      expect(row.autoApply).toBe(fp.autoApply);
      expect(row.vatRequired).toBe(fp.vatRequired);
      expect(row.active).toBe(fp.active);
    }
  });

  test('the UKXI country group matches Odoo', () => {
    const odoo = vector.countryGroups.find((g) => g.code === 'UKXI')!;
    expect(odoo.countryCodes).toEqual(['GB', 'XI']);
  });
});
