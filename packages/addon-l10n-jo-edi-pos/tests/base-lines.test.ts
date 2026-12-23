import { describe, expect, test } from 'bun:test';

import { joPosBaseLinesEdiIds } from '@odoo/addon-l10n-jo-edi-pos';
import type { JoBaseLineRef } from '@odoo/addon-l10n-jo-edi';

// Ported from odoo-old/addons/l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py:67-96
// and its tests test_credit_notes_lines_matching* (Odoo 20 @ 67611077d3ee).
// Unlike invoices, POS refund lines carry negative quantities; the match uses
// their absolute value.

const PRECISIONS = { productPrice: 2, discount: 2, productUnit: 2 };

function line(overrides: Partial<JoBaseLineRef> & { productId: string }): JoBaseLineRef {
  return { priceUnit: 10, quantity: 10, discount: 0, ...overrides };
}

describe('Jordan POS refund line matching', () => {
  // Odoo test_credit_notes_lines_matching: the order has lines 1-4, the refund
  // lines reuse the matching ids and the unmatched one overflows to 5.
  test('first vector from test_credit_notes_lines_matching', () => {
    const ediIds = joPosBaseLinesEdiIds({
      invoiceBaseLines: [
        line({ productId: 'A', priceUnit: 10, quantity: 10, discount: 10 }),
        line({ productId: 'A', priceUnit: 10, quantity: 10, discount: 20 }),
        line({ productId: 'B', priceUnit: 10, quantity: 10 }),
        line({ productId: 'B', priceUnit: 20, quantity: 10 }),
      ],
      refundBaseLines: [
        line({ productId: 'B', priceUnit: 20, quantity: -3 }),
        line({ productId: 'A', priceUnit: 10, quantity: -10, discount: 10 }),
        line({ productId: 'A', priceUnit: 10, quantity: -1, discount: 20 }),
        line({ productId: 'B', priceUnit: 30, quantity: -10 }),
      ],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 4, 2: 1, 3: 2, 4: 5 });
  });

  // Odoo test_credit_notes_lines_matching_2: the line label is not part of
  // the match, and an order line is consumed once.
  test('second vector from test_credit_notes_lines_matching_2', () => {
    const ediIds = joPosBaseLinesEdiIds({
      invoiceBaseLines: [
        line({ productId: 'A', quantity: 1 }),
        line({ productId: 'A', quantity: 3 }),
        line({ productId: 'A', quantity: 2 }),
      ],
      refundBaseLines: [
        line({ productId: 'A', quantity: -2 }),
        line({ productId: 'A', quantity: -1 }),
        line({ productId: 'A', quantity: -2 }),
      ],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 3, 2: 1, 3: 2 });
  });

  test('the smallest matching order quantity wins', () => {
    const ediIds = joPosBaseLinesEdiIds({
      invoiceBaseLines: [
        line({ productId: 'A', quantity: 5 }),
        line({ productId: 'A', quantity: 3 }),
      ],
      refundBaseLines: [line({ productId: 'A', quantity: -3 })],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 2 });
  });

  test('a refund quantity larger than the order line does not match', () => {
    const ediIds = joPosBaseLinesEdiIds({
      invoiceBaseLines: [line({ productId: 'A', quantity: 2 })],
      refundBaseLines: [line({ productId: 'A', quantity: -3 })],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 2 });
  });

  test('price unit and discount compare at their decimal precision', () => {
    const ediIds = joPosBaseLinesEdiIds({
      invoiceBaseLines: [line({ productId: 'A', priceUnit: 10.0003, quantity: 5 })],
      refundBaseLines: [line({ productId: 'A', priceUnit: 10.0004, quantity: -5 })],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 1 });
  });

  test('document allowance-charge refund lines are skipped when numbering', () => {
    const ediIds = joPosBaseLinesEdiIds({
      invoiceBaseLines: [line({ productId: 'A', quantity: 10 })],
      refundBaseLines: [
        line({ productId: 'X', quantity: -1, specialType: 'early_payment' }),
        line({ productId: 'A', quantity: -1 }),
      ],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 1 });
  });

  test('a refund without matching order lines starts the overflow at one', () => {
    const ediIds = joPosBaseLinesEdiIds({
      invoiceBaseLines: [],
      refundBaseLines: [
        line({ productId: 'A', quantity: -1 }),
        line({ productId: 'B', quantity: -2 }),
      ],
      precisions: PRECISIONS,
    });
    expect(ediIds).toEqual({ 1: 1, 2: 2 });
  });
});
