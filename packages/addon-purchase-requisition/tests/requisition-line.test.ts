// Odoo 20 source: odoo-old/addons/purchase_requisition/models/purchase_requisition.py:163-388.
import { describe, expect, test } from 'bun:test';

import {
  canChangeRequisitionLineType,
  computeRequisitionLineParentIds,
  computeRequisitionLinePriceSubtotal,
  computeRequisitionSectionTotals,
  getRequisitionDisplayLineValues,
  getRequisitionLineTypeErrorMessage,
  getRequisitionSectionLines,
  isBlanketOrderLinePriceValid,
  isRequisitionLineInSection,
  prepareRequisitionPurchaseOrderLine,
  shouldCreateSupplierInfo,
  shouldUnlinkRequisitionSupplierInfo,
  validateRequisitionLineType,
} from '../index';

describe('purchase.requisition.line', () => {
  test('_check_line_type: a section or note cannot have a product', () => {
    expect(validateRequisitionLineType({ displayType: 'line_section', productId: 7 })).toBe(
      'section_with_product',
    );
    expect(getRequisitionLineTypeErrorMessage('section_with_product')).toBe(
      'A section or note line cannot have a product.',
    );
  });

  test('_check_line_type: a product line requires a product', () => {
    expect(validateRequisitionLineType({ displayType: null, productId: null })).toBe(
      'product_required',
    );
    expect(getRequisitionLineTypeErrorMessage('product_required')).toBe(
      'A product is required on purchase agreement lines.',
    );
  });

  test('_check_line_type: both valid shapes pass', () => {
    expect(validateRequisitionLineType({ displayType: null, productId: 7 })).toBeNull();
    expect(validateRequisitionLineType({ displayType: 'line_note', productId: null })).toBeNull();
  });

  test('_compute_price_subtotal: a section or note is zero', () => {
    expect(computeRequisitionLinePriceSubtotal('line_section', 3, 20)).toBe(0);
  });

  test('_compute_price_subtotal: quantity times unit price', () => {
    expect(computeRequisitionLinePriceSubtotal(null, 3, 20)).toBe(60);
  });

  test('_compute_parent_id: sections, subsections and other lines nest by sequence', () => {
    const parents = computeRequisitionLineParentIds([
      { id: 1, requisitionId: 10, displayType: null, sequence: 30 },
      { id: 2, requisitionId: 10, displayType: 'line_section', sequence: 10 },
      { id: 3, requisitionId: 10, displayType: 'line_subsection', sequence: 20 },
      { id: 4, requisitionId: 10, displayType: null, sequence: 40 },
      { id: 5, requisitionId: 10, displayType: 'line_note', sequence: 50 },
      { id: 6, requisitionId: 11, displayType: null, sequence: 10 },
    ]);
    expect(parents.get(2)).toBeNull();
    expect(parents.get(3)).toBe(2);
    expect(parents.get(1)).toBe(3);
    expect(parents.get(4)).toBe(3);
    // A note does not become a parent: it inherits the last subsection.
    expect(parents.get(5)).toBe(3);
    expect(parents.get(6)).toBeNull();
  });

  test('_compute_parent_id: input order does not matter, sequence order does', () => {
    const parents = computeRequisitionLineParentIds([
      { id: 4, requisitionId: 10, displayType: null, sequence: 40 },
      { id: 3, requisitionId: 10, displayType: 'line_subsection', sequence: 20 },
      { id: 2, requisitionId: 10, displayType: 'line_section', sequence: 10 },
    ]);
    expect(parents.get(3)).toBe(2);
    expect(parents.get(4)).toBe(3);
  });

  test('_compute_parent_id: a new section resets the subsection', () => {
    const parents = computeRequisitionLineParentIds([
      { id: 1, requisitionId: 10, displayType: 'line_section', sequence: 10 },
      { id: 2, requisitionId: 10, displayType: 'line_subsection', sequence: 20 },
      { id: 3, requisitionId: 10, displayType: 'line_section', sequence: 30 },
      { id: 4, requisitionId: 10, displayType: null, sequence: 40 },
    ]);
    expect(parents.get(4)).toBe(3);
  });

  test('_compute_parent_id: a line without agreement has no parent', () => {
    const parents = computeRequisitionLineParentIds([
      { id: 1, requisitionId: null, displayType: 'line_section', sequence: 10 },
      { id: 2, requisitionId: null, displayType: null, sequence: 20 },
    ]);
    expect(parents.get(1)).toBeNull();
    expect(parents.get(2)).toBeNull();
  });

  test('_is_line_in_section: a direct child belongs to the section', () => {
    const section = { id: 1, displayType: 'line_section' as const, parentId: null };
    expect(isRequisitionLineInSection(section, { parentId: 1, parent: section })).toBe(true);
  });

  test('_is_line_in_section: a subsection child belongs indirectly', () => {
    const section = { id: 1, displayType: 'line_section' as const, parentId: null };
    const subsection = { id: 2, displayType: 'line_subsection' as const, parentId: 1 };
    expect(isRequisitionLineInSection(section, { parentId: 2, parent: subsection })).toBe(true);
  });

  test('_is_line_in_section: the indirect branch needs a section and a subsection parent', () => {
    const note = { id: 1, displayType: 'line_note' as const, parentId: null };
    const subsection = { id: 2, displayType: 'line_subsection' as const, parentId: 1 };
    expect(isRequisitionLineInSection(note, { parentId: 2, parent: subsection })).toBe(false);
    const section = { id: 1, displayType: 'line_section' as const, parentId: null };
    const otherParent = { id: 2, displayType: 'line_note' as const, parentId: 1 };
    expect(isRequisitionLineInSection(section, { parentId: 2, parent: otherParent })).toBe(false);
    expect(isRequisitionLineInSection(section, { parentId: 3, parent: null })).toBe(false);
  });

  test('_get_section_lines and _get_section_totals: direct and subsection children only', () => {
    const section = { id: 1, displayType: 'line_section' as const, parentId: null };
    const lines = [
      { id: 10, parentId: 1, parent: section, amount: 10 },
      {
        id: 11,
        parentId: 2,
        parent: { id: 2, displayType: 'line_subsection' as const, parentId: 1 },
        amount: 5,
      },
      {
        id: 12,
        parentId: 3,
        parent: { id: 3, displayType: 'line_section' as const, parentId: null },
        amount: 100,
      },
    ];
    expect(getRequisitionSectionLines(section, lines).map((line) => line.id)).toEqual([10, 11]);
    expect(computeRequisitionSectionTotals(section, lines, (line) => line.amount)).toBe(15);
  });

  test('_get_display_line_vals: a display line forces empty product values', () => {
    expect(getRequisitionDisplayLineValues()).toEqual({
      productId: null,
      productQty: 0,
      uomId: null,
      priceUnit: 0,
    });
  });

  test('write: the line type cannot change', () => {
    expect(canChangeRequisitionLineType('line_section', 'line_section')).toBe(true);
    expect(canChangeRequisitionLineType(null, null)).toBe(true);
    expect(canChangeRequisitionLineType('line_section', null)).toBe(false);
  });

  test('create/write: a confirmed blanket order line needs a positive price', () => {
    expect(
      isBlanketOrderLinePriceValid({
        requisitionType: 'blanket_order',
        requisitionState: 'confirmed',
        priceUnit: 0,
      }),
    ).toBe(false);
    expect(
      isBlanketOrderLinePriceValid({
        requisitionType: 'blanket_order',
        requisitionState: 'confirmed',
        priceUnit: 10,
      }),
    ).toBe(true);
  });

  test('create/write: draft, cancelled and closed agreements or a template skip the check', () => {
    for (const state of ['draft', 'cancel', 'done'] as const) {
      expect(
        isBlanketOrderLinePriceValid({
          requisitionType: 'blanket_order',
          requisitionState: state,
          priceUnit: 0,
        }),
      ).toBe(true);
    }
    expect(
      isBlanketOrderLinePriceValid({
        requisitionType: 'purchase_template',
        requisitionState: 'confirmed',
        priceUnit: 0,
      }),
    ).toBe(true);
  });

  test('_create_supplier_info: only a product line of a blanket order with a vendor', () => {
    expect(
      shouldCreateSupplierInfo({
        displayType: null,
        requisitionType: 'blanket_order',
        vendorId: 9,
      }),
    ).toBe(true);
    expect(
      shouldCreateSupplierInfo({
        displayType: 'line_note',
        requisitionType: 'blanket_order',
        vendorId: 9,
      }),
    ).toBe(false);
    expect(
      shouldCreateSupplierInfo({
        displayType: null,
        requisitionType: 'purchase_template',
        vendorId: 9,
      }),
    ).toBe(false);
    expect(
      shouldCreateSupplierInfo({
        displayType: null,
        requisitionType: 'blanket_order',
        vendorId: null,
      }),
    ).toBe(false);
  });

  test('unlink: supplier infos go unless the agreement is draft, cancelled or closed', () => {
    expect(shouldUnlinkRequisitionSupplierInfo('confirmed')).toBe(true);
    expect(shouldUnlinkRequisitionSupplierInfo('draft')).toBe(false);
    expect(shouldUnlinkRequisitionSupplierInfo('cancel')).toBe(false);
    expect(shouldUnlinkRequisitionSupplierInfo('done')).toBe(false);
  });

  test('_prepare_purchase_order_line: a display line keeps type, name and sequence', () => {
    expect(
      prepareRequisitionPurchaseOrderLine({
        kind: 'display',
        displayType: 'line_note',
        name: 'A note',
        sequence: 5,
      }),
    ).toEqual({ kind: 'display', displayType: 'line_note', name: 'A note', sequence: 5 });
  });

  test('_prepare_purchase_order_line: a product line appends the variant description', () => {
    expect(
      prepareRequisitionPurchaseOrderLine({
        kind: 'product',
        name: 'Desk',
        productId: 7,
        uomId: 5,
        productQty: 2,
        priceUnit: 20,
        taxIds: [1, 2],
        datePlanned: '2026-01-05 10:00:00',
        analyticDistribution: { '3': 100 },
        sequence: 1,
        productDescriptionVariants: 'Black',
      }),
    ).toEqual({
      kind: 'product',
      name: 'Desk\nBlack',
      productId: 7,
      uomId: 5,
      productQty: 2,
      priceUnit: 20,
      taxIds: [1, 2],
      datePlanned: '2026-01-05 10:00:00',
      analyticDistribution: { '3': 100 },
      sequence: 1,
    });
  });

  test('_prepare_purchase_order_line: without variants the name is unchanged', () => {
    const values = prepareRequisitionPurchaseOrderLine({
      kind: 'product',
      name: 'Desk',
      productId: 7,
      uomId: 5,
      productQty: 2,
      priceUnit: 20,
      taxIds: [],
      datePlanned: '2026-01-05 10:00:00',
      analyticDistribution: null,
      sequence: 1,
      productDescriptionVariants: null,
    });
    expect(values.kind).toBe('product');
    if (values.kind === 'product') expect(values.name).toBe('Desk');
  });
});
