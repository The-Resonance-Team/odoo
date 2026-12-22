import { describe, expect, test } from 'bun:test';

import { repairDocumentTitle, REPAIR_ORDER_TITLE, REPAIR_QUOTATION_TITLE } from '../index';

describe('repair document title', () => {
  test('draft is a quotation, any other state an order', () => {
    expect(repairDocumentTitle({ _name: 'repair.order', state: 'draft' })).toBe(
      REPAIR_QUOTATION_TITLE,
    );
    for (const state of ['confirmed', 'under_repair', 'ready', 'done', 'cancel']) {
      expect(repairDocumentTitle({ _name: 'repair.order', state })).toBe(REPAIR_ORDER_TITLE);
    }
  });

  test('another model or no record renders no title', () => {
    expect(repairDocumentTitle({ _name: 'sale.order', state: 'draft' })).toBeNull();
    expect(repairDocumentTitle(null)).toBeNull();
  });
});
