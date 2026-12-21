import { describe, expect, test } from 'bun:test';

import { deliveryDateOnPost, isSaleDocument, showDeliveryDate } from '@odoo/addon-l10n-hu';

describe('HU delivery-date decisions (l10n_hu/models/account_move.py)', () => {
  test('is_sale_document without receipts is out_invoice/out_refund', () => {
    expect(isSaleDocument('out_invoice')).toBe(true);
    expect(isSaleDocument('out_refund')).toBe(true);
    expect(isSaleDocument('out_receipt')).toBe(false);
    expect(isSaleDocument('in_invoice')).toBe(false);
    expect(isSaleDocument('entry')).toBe(false);
  });

  test('show_delivery_date: HU shows it for every sale document', () => {
    expect(
      showDeliveryDate({ countryCode: 'HU', moveType: 'out_invoice', deliveryDate: null }),
    ).toBe(true);
    expect(
      showDeliveryDate({ countryCode: 'HU', moveType: 'out_refund', deliveryDate: null }),
    ).toBe(true);
    expect(
      showDeliveryDate({ countryCode: 'HU', moveType: 'in_invoice', deliveryDate: null }),
    ).toBe(false);
  });

  test('show_delivery_date: other countries keep the base compute', () => {
    expect(
      showDeliveryDate({ countryCode: 'DE', moveType: 'out_invoice', deliveryDate: '2026-01-01' }),
    ).toBe(true);
    expect(
      showDeliveryDate({ countryCode: 'DE', moveType: 'out_invoice', deliveryDate: null }),
    ).toBe(false);
    expect(
      showDeliveryDate({ countryCode: null, moveType: 'out_invoice', deliveryDate: '2026-01-01' }),
    ).toBe(true);
  });

  test('_post: HU sale document without delivery date takes the invoice date', () => {
    expect(
      deliveryDateOnPost({
        countryCode: 'HU',
        moveType: 'out_invoice',
        deliveryDate: null,
        invoiceDate: '2026-01-02',
      }),
    ).toBe('2026-01-02');
    expect(
      deliveryDateOnPost({
        countryCode: 'HU',
        moveType: 'out_invoice',
        deliveryDate: '2026-01-01',
        invoiceDate: '2026-01-02',
      }),
    ).toBe('2026-01-01');
  });

  test('_post leaves purchases, non-HU moves and empty invoice dates alone', () => {
    expect(
      deliveryDateOnPost({
        countryCode: 'HU',
        moveType: 'in_invoice',
        deliveryDate: null,
        invoiceDate: '2026-01-02',
      }),
    ).toBeNull();
    expect(
      deliveryDateOnPost({
        countryCode: 'DE',
        moveType: 'out_invoice',
        deliveryDate: null,
        invoiceDate: '2026-01-02',
      }),
    ).toBeNull();
    expect(
      deliveryDateOnPost({
        countryCode: 'HU',
        moveType: 'out_invoice',
        deliveryDate: null,
        invoiceDate: null,
      }),
    ).toBeNull();
  });
});
