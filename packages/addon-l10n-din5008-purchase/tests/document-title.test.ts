import { describe, expect, test } from 'bun:test';

import {
  CANCELLED_PURCHASE_ORDER_TITLE,
  PURCHASE_ORDER_TITLE,
  PURCHASE_QUOTATION_TITLE,
  purchaseDocumentTitle,
  type PurchaseTitleInput,
} from '../index';

// Expected values are transcribed from the Odoo 20 template:
// l10n_din5008_purchase/report/din5008_purchase_order_templates.xml:51-57.

const order = (state: string | null): PurchaseTitleInput => ({ model: 'purchase.order', state });

describe('purchaseDocumentTitle', () => {
  test('RFQ states share the Request for Quotation title (:53)', () => {
    expect(purchaseDocumentTitle(order('draft'))).toBe('Request for Quotation');
    expect(purchaseDocumentTitle(order('sent'))).toBe('Request for Quotation');
    expect(purchaseDocumentTitle(order('to approve'))).toBe('Request for Quotation');
  });

  test('a confirmed order is a Purchase Order (:54)', () => {
    expect(purchaseDocumentTitle(order('purchase'))).toBe('Purchase Order');
  });

  test('a cancelled order says so (:55)', () => {
    expect(purchaseDocumentTitle(order('cancel'))).toBe('Cancelled Purchase Order');
  });

  test('an unlisted state renders the empty span', () => {
    expect(purchaseDocumentTitle(order('done'))).toBe('');
    expect(purchaseDocumentTitle(order(null))).toBe('');
  });

  test('another model or no record renders nothing (:52)', () => {
    expect(purchaseDocumentTitle({ model: 'purchase.order.line', state: 'purchase' })).toBe('');
    expect(purchaseDocumentTitle({ model: 'account.move', state: 'purchase' })).toBe('');
    expect(purchaseDocumentTitle(null)).toBe('');
    expect(purchaseDocumentTitle(undefined)).toBe('');
  });

  test('the title constants are the Odoo source strings', () => {
    expect(PURCHASE_QUOTATION_TITLE).toBe('Request for Quotation');
    expect(PURCHASE_ORDER_TITLE).toBe('Purchase Order');
    expect(CANCELLED_PURCHASE_ORDER_TITLE).toBe('Cancelled Purchase Order');
  });
});
