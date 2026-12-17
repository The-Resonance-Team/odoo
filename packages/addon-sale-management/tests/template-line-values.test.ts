// Odoo 20 source: odoo-old/addons/sale_management/models/
// sale_order_template_line.py (pinned 67611077d3ee).
import { describe, expect, test } from 'bun:test';

import type { OrderLineValuesInput, TemplateSectionLine } from '../index';

import {
  applyDisplayTypeDefaults,
  checkDisplayTypeChange,
  computeParentIds,
  computeSectionQty,
  computeSectionUomId,
  computeTemplateLineProductUomId,
  DISPLAY_TYPE_CHANGE_ERROR,
  filterCustomAttributeValues,
  filterNoVariantAttributeValues,
  prepareOrderLineValues,
} from '../index';

describe('filterCustomAttributeValues (_compute_custom_attribute_values, :218-230)', () => {
  test('a productless line clears its custom values', () => {
    expect(
      filterCustomAttributeValues({
        productId: null,
        customValues: [{ id: 1n, ptavId: 5n }],
        validValueIds: [5n],
      }),
    ).toEqual([]);
  });

  test('values whose attribute value is not valid are removed', () => {
    expect(
      filterCustomAttributeValues({
        productId: 1n,
        customValues: [
          { id: 1n, ptavId: 5n },
          { id: 2n, ptavId: 6n },
          { id: 3n, ptavId: null },
        ],
        validValueIds: [5n],
      }),
    ).toEqual([1n]);
  });
});

describe('filterNoVariantAttributeValues (_compute_no_variant_attribute_values, :232-244)', () => {
  test('a productless line clears its values', () => {
    expect(
      filterNoVariantAttributeValues({
        productId: null,
        values: [{ id: 1n, originId: 5n }],
        validValueIds: [5n],
      }),
    ).toEqual([]);
  });

  test('the origin id decides validity', () => {
    expect(
      filterNoVariantAttributeValues({
        productId: 1n,
        values: [
          { id: 1n, originId: 5n },
          { id: 2n, originId: 6n },
        ],
        validValueIds: [5n],
      }),
    ).toEqual([1n]);
  });
});

describe('computeTemplateLineProductUomId (_compute_product_uom_id, :251-260)', () => {
  test('display lines have none, productless lines the unit, product lines the product unit', () => {
    expect(
      computeTemplateLineProductUomId({
        displayType: 'line_section',
        productId: 1n,
        productUomId: 5n,
        defaultUnitUomId: 1n,
      }),
    ).toBeNull();
    expect(
      computeTemplateLineProductUomId({
        displayType: false,
        productId: null,
        productUomId: null,
        defaultUnitUomId: 1n,
      }),
    ).toBe(1n);
    expect(
      computeTemplateLineProductUomId({
        displayType: false,
        productId: 1n,
        productUomId: 5n,
        defaultUnitUomId: 1n,
      }),
    ).toBe(5n);
  });
});

describe('computeParentIds (_compute_parent_id, :262-281)', () => {
  const lines: TemplateSectionLine[] = [
    { id: 6n, displayType: false, sequence: 6 },
    { id: 4n, displayType: false, sequence: 4 },
    { id: 3n, displayType: 'line_subsection', sequence: 3 },
    { id: 2n, displayType: false, sequence: 2 },
    { id: 1n, displayType: 'line_section', sequence: 1 },
    { id: 5n, displayType: 'line_section', sequence: 5 },
  ];

  test('sections and subsections are the parents by sequence', () => {
    expect([
      ...computeParentIds({
        groups: [{ templateId: 1n, lines }],
        optionIds: lines.map((line) => line.id),
      }),
    ]).toEqual([
      [1n, null],
      [2n, 1n],
      [3n, 1n],
      [4n, 3n],
      [5n, null],
      [6n, 5n],
    ]);
  });

  test('only the computed lines get an entry', () => {
    expect([...computeParentIds({ groups: [{ templateId: 1n, lines }], optionIds: [4n] })]).toEqual(
      [[4n, 3n]],
    );
  });

  test('lines without a template have no parent', () => {
    expect([
      ...computeParentIds({ groups: [{ templateId: null, lines: [lines[2]!] }], optionIds: [3n] }),
    ]).toEqual([[3n, null]]);
  });
});

describe('section computes (_compute_section_qty :288-294, _compute_section_uom_id :296-303)', () => {
  test('a section or subsection has quantity 1, another line Odoo False', () => {
    expect(computeSectionQty('line_section')).toBe(1);
    expect(computeSectionQty('line_subsection')).toBe(1);
    expect(computeSectionQty(false)).toBeNull();
  });

  test('a section or subsection gets the unit UoM', () => {
    expect(computeSectionUomId('line_section', 7n)).toBe(7n);
    expect(computeSectionUomId('line_subsection', 7n)).toBe(7n);
    expect(computeSectionUomId('line_note', 7n)).toBeNull();
  });
});

describe('applyDisplayTypeDefaults (create, :329-334)', () => {
  test('a display line clears product, quantity and UoM', () => {
    expect(
      applyDisplayTypeDefaults({
        vals: {
          display_type: 'line_section',
          product_id: 1n,
          product_uom_qty: 2,
          product_uom_id: 3n,
        },
        defaultDisplayType: false,
      }),
    ).toEqual({
      display_type: 'line_section',
      product_id: null,
      product_uom_qty: 0,
      product_uom_id: null,
    });
  });

  test('an explicit falsy display type does not fall back to the default', () => {
    expect(
      applyDisplayTypeDefaults({
        vals: { display_type: false, product_id: 1n },
        defaultDisplayType: 'line_section',
      }),
    ).toEqual({ display_type: false, product_id: 1n });
  });

  test('a missing display type uses the default', () => {
    expect(
      applyDisplayTypeDefaults({
        vals: { product_id: 1n },
        defaultDisplayType: 'line_note',
      }),
    ).toEqual({ product_id: null, product_uom_qty: 0, product_uom_id: null });
  });
});

describe('checkDisplayTypeChange (write, :336-346)', () => {
  test('the type of an existing line cannot change', () => {
    expect(
      checkDisplayTypeChange({ currentDisplayTypes: ['line_section'], newDisplayType: false }),
    ).toBe(DISPLAY_TYPE_CHANGE_ERROR);
  });

  test('a same-type write is allowed', () => {
    expect(
      checkDisplayTypeChange({
        currentDisplayTypes: ['line_section'],
        newDisplayType: 'line_section',
      }),
    ).toBeNull();
  });

  test('False and null are the same empty display type', () => {
    expect(
      checkDisplayTypeChange({ currentDisplayTypes: [false], newDisplayType: null }),
    ).toBeNull();
    expect(
      checkDisplayTypeChange({ currentDisplayTypes: [null], newDisplayType: false }),
    ).toBeNull();
  });
});

describe('prepareOrderLineValues (_prepare_order_line_values, :355-412)', () => {
  const base: OrderLineValuesInput = {
    collapseComposition: false,
    collapsePrices: true,
    displayType: false,
    isOptional: false,
    productUomQty: 2,
    productUomId: 3n,
    sequence: 10,
    sectionQty: null,
    sectionUomId: null,
    name: 'Line',
    discount: 5,
    priceUnit: 100,
    noVariantAttributeValueIds: [] as bigint[],
    customAttributeValues: [] as { ptavId: bigint | null; customValue: string }[],
    productId: 1n,
    taxIds: [] as (number | string)[],
  };

  test('a productless line takes mapped taxes, discount and converted price', () => {
    expect(
      prepareOrderLineValues({
        ...base,
        productId: null,
        taxIds: [1, 2],
        fiscalPosition: { id: 10, taxMap: new Map([[1, [11]]]) },
        convertPrice: (price) => price * 2,
      }),
    ).toEqual({
      collapse_composition: false,
      collapse_prices: true,
      display_type: false,
      is_optional: false,
      product_uom_qty: 2,
      product_uom_id: 3n,
      sequence: 10,
      section_qty: null,
      section_uom_id: null,
      name: 'Line',
      tax_ids: [[6, 0, [11, 2]]],
      discount: 5,
      price_unit: 200,
    });
  });

  test('an empty name is not copied', () => {
    const values = prepareOrderLineValues({ ...base, name: '', productId: null });
    expect('name' in values).toBe(false);
  });

  test('a product line takes the product, values and custom commands', () => {
    expect(
      prepareOrderLineValues({
        ...base,
        name: null,
        productId: 8n,
        taxIds: [],
        noVariantAttributeValueIds: [4n],
        customAttributeValues: [{ ptavId: 5n, customValue: 'engraved' }],
      }),
    ).toEqual({
      collapse_composition: false,
      collapse_prices: true,
      display_type: false,
      is_optional: false,
      product_uom_qty: 2,
      product_uom_id: 3n,
      sequence: 10,
      section_qty: null,
      section_uom_id: null,
      product_id: 8n,
      product_no_variant_attribute_value_ids: [[6, 0, [4n]]],
      product_custom_attribute_value_ids: [
        [0, 0, { custom_product_template_attribute_value_id: 5n, custom_value: 'engraved' }],
      ],
    });
  });
});
