import { describe, expect, test } from 'bun:test';

import { UG_TAXES, ugFiscalPositionTaxMap } from '@odoo/addon-l10n-ug';
import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

const idByXmlid = new Map(UG_TAXES.map((tax, index) => [tax.xmlid, index + 1]));
const id = (xmlid: string): number => {
  const found = idByXmlid.get(xmlid);
  if (found === undefined) throw new Error(`unknown tax ${xmlid}`);
  return found;
};

describe('ugFiscalPositionTaxMap (_compute_tax_map)', () => {
  const taxMap = ugFiscalPositionTaxMap();

  test('the International position remaps local taxes to export/import taxes', () => {
    const international = taxMap.get('fiscal_position_template_non_ugandian');
    expect(international?.get('sale_vat_18')).toEqual(['sale_export_0']);
    expect(international?.get('sale_zero_rated')).toEqual(['sale_export_0']);
    expect(international?.get('sale_exempt')).toEqual(['sale_export_0']);
    expect(international?.get('purchase_vat_18')).toEqual(['purchase_import_vat_18']);
    expect(international?.get('purchase_admin_exp_18')).toEqual(['purchase_import_vat_18']);
    expect([...(international?.keys() ?? [])]).toHaveLength(12);
  });

  test('the National position maps nothing: no national tax lists originals', () => {
    expect(taxMap.has('fiscal_position_template_national')).toBe(false);
  });

  test('matches pkg-tax computeTaxMap for both positions', () => {
    for (const position of [
      'fiscal_position_template_national',
      'fiscal_position_template_non_ugandian',
    ]) {
      const destTaxes = UG_TAXES.filter((t) => t.fiscalPositionXmlids.includes(position));
      const reference = computeTaxMap(
        destTaxes.map((t) => ({
          id: id(t.xmlid),
          originalTaxIds: t.originalTaxXmlids.map(id),
        })),
      );
      const ported = taxMap.get(position) ?? new Map<string, readonly string[]>();
      const entriesOf = (map: ReadonlyMap<unknown, readonly unknown[]>): string[] =>
        [...map].map(([key, values]) => `${String(key)}:${values.map(String).join(',')}`).sort();
      expect(
        entriesOf(new Map([...ported].map(([src, dests]) => [id(src), dests.map(id)]))),
      ).toEqual(entriesOf(reference));
    }
  });
});

describe('mapTax on the UG data', () => {
  const positionId = 10_000;
  const international = {
    id: positionId,
    taxMap: computeTaxMap(
      UG_TAXES.filter((t) =>
        t.fiscalPositionXmlids.includes('fiscal_position_template_non_ugandian'),
      ).map((t) => ({ id: id(t.xmlid), originalTaxIds: t.originalTaxXmlids.map(id) })),
    ),
  };

  test('a mapped local tax becomes the export tax', () => {
    expect(
      mapTax(international, [{ id: id('sale_vat_18'), fiscalPositionIds: [positionId] }]),
    ).toEqual([id('sale_export_0')]);
  });

  test('a tax restricted to another position and not mapped is dropped', () => {
    expect(
      mapTax(international, [{ id: id('sale_import_services_18'), fiscalPositionIds: [1] }]),
    ).toEqual([]);
  });

  test('a mapped tax follows the map even when it lists another position', () => {
    // purchase_admin_exp_18 is a source of the International map.
    expect(
      mapTax(international, [{ id: id('purchase_admin_exp_18'), fiscalPositionIds: [1] }]),
    ).toEqual([id('purchase_import_vat_18')]);
  });
});
