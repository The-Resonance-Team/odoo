import { describe, expect, test } from 'bun:test';

import {
  computeBestCellClassSuffix,
  isCurrentRecord,
  selectCompareOrderId,
  shouldOpenRecord,
  shouldShowUnlinkButton,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_alternative/static/src/
// (pinned 67611077d3ee), lines cited per describe. These decisions have no
// Odoo unit tests; the widget behaviors are asserted here from the source.

describe('isCurrentRecord (purchase_order_alternatives_widget.js:7-11)', () => {
  test('a row is current when its resId is the edited record', () => {
    expect(isCurrentRecord(1, 1)).toBe(true);
    expect(isCurrentRecord(1, 2)).toBe(false);
    expect(isCurrentRecord(null, null)).toBe(true);
  });
});

describe('shouldShowUnlinkButton (RecordRow xpath)', () => {
  const base = { displayOptionalFields: false, hasX2ManyAction: false, isCurrentRecord: false };

  test('the current record never shows the unlink button', () => {
    expect(
      shouldShowUnlinkButton({ ...base, displayOptionalFields: true, isCurrentRecord: true }),
    ).toBe(false);
    expect(shouldShowUnlinkButton({ ...base, hasX2ManyAction: true, isCurrentRecord: true })).toBe(
      false,
    );
  });

  test('optional fields or an x2many action show it on other rows', () => {
    expect(shouldShowUnlinkButton({ ...base, displayOptionalFields: true })).toBe(true);
    expect(shouldShowUnlinkButton({ ...base, hasX2ManyAction: true })).toBe(true);
  });

  test('neither hides it', () => {
    expect(shouldShowUnlinkButton(base)).toBe(false);
  });
});

describe('shouldOpenRecord (purchase_order_alternatives_widget.js:40-49)', () => {
  test('never reopens the record already open', () => {
    expect(shouldOpenRecord(2, 1)).toBe(true);
    expect(shouldOpenRecord(1, 1)).toBe(false);
  });
});

describe('selectCompareOrderId (purchase_order_line_compare_list_renderer.js:26-30)', () => {
  test('the purchase order context wins over the active id', () => {
    expect(selectCompareOrderId({ purchaseOrderId: 5, activeId: 3 })).toBe(5);
    expect(selectCompareOrderId({ activeId: 3 })).toBe(3);
    expect(selectCompareOrderId({})).toBeNull();
  });
});

describe('computeBestCellClassSuffix (purchase_order_line_compare_list_renderer.js:37-48)', () => {
  const bestFields = { bestPriceIds: [1], bestDateIds: [2], bestPriceUnitIds: [3] };

  test('the best price colors the subtotal columns', () => {
    expect(computeBestCellClassSuffix('price_subtotal', 1, bestFields)).toBe(' text-success');
    expect(computeBestCellClassSuffix('price_total_cc', 1, bestFields)).toBe(' text-success');
  });

  test('the best date colors the planned date', () => {
    expect(computeBestCellClassSuffix('date_planned', 2, bestFields)).toBe(' text-success');
  });

  test('the best unit price colors the unit price', () => {
    expect(computeBestCellClassSuffix('price_unit', 3, bestFields)).toBe(' text-success');
  });

  test('other columns or non-best lines get no class', () => {
    expect(computeBestCellClassSuffix('price_unit', 1, bestFields)).toBe('');
    expect(computeBestCellClassSuffix('name', 1, bestFields)).toBe('');
    expect(computeBestCellClassSuffix('date_planned', 1, bestFields)).toBe('');
  });
});
