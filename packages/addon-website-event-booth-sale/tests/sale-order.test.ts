import { describe, expect, test } from 'bun:test';

import {
  BOOTH_PRODUCT_MISMATCH,
  BOOTH_QUANTITY_CHANGE_WARNING,
  filterCartProductLinesByBooth,
  prepareOrderLineUpdateValues,
  prepareOrderLineValues,
  verifyUpdatedQuantity,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth_sale/models/sale_order.py.

describe('filterCartProductLinesByBooth (sale_order.py:16-30)', () => {
  const lines = [
    { id: 1, eventBoothPendingIds: [10, 11] },
    { id: 2, eventBoothPendingIds: [20] },
    { id: 3, eventBoothPendingIds: [] as number[] },
  ];

  test('no requested booth ids keeps the super lines', () => {
    expect(filterCartProductLinesByBooth(lines, null)).toBeInstanceOf(Array);
    expect(filterCartProductLinesByBooth(lines, null)).toEqual(lines);
    expect(filterCartProductLinesByBooth(lines, undefined)).toEqual(lines);
    expect(filterCartProductLinesByBooth(lines, [])).toEqual(lines);
  });

  test('filters to lines that overlap the requested booth ids', () => {
    // sale_order.py:27-30: any(booth.id in event_booth_pending_ids ...)
    expect(filterCartProductLinesByBooth(lines, [11, 99])).toEqual([lines[0]]);
    expect(filterCartProductLinesByBooth(lines, [20])).toEqual([lines[1]]);
  });

  test('a line with multiple overlapping booths is kept once', () => {
    expect(filterCartProductLinesByBooth(lines, [10, 11])).toEqual([lines[0]]);
  });

  test('no overlap returns no lines', () => {
    expect(filterCartProductLinesByBooth(lines, [999])).toEqual([]);
  });

  test('does not mutate the input lines', () => {
    const original = [{ id: 1, eventBoothPendingIds: [1] }];
    const result = filterCartProductLinesByBooth(original, null);
    expect(result).not.toBe(original);
    expect(result[0]).toBe(original[0]);
  });
});

describe('verifyUpdatedQuantity (sale_order.py:32-37)', () => {
  test('an event booth product cannot be raised above 1', () => {
    expect(
      verifyUpdatedQuantity({
        serviceTracking: 'event_booth',
        newQuantity: 2,
        superQuantity: 2,
        superWarning: '',
      }),
    ).toEqual({ quantity: 1, warning: BOOTH_QUANTITY_CHANGE_WARNING });
  });

  test('an event booth product at quantity 1 keeps the super decision', () => {
    expect(
      verifyUpdatedQuantity({
        serviceTracking: 'event_booth',
        newQuantity: 1,
        superQuantity: 1,
        superWarning: '',
      }),
    ).toEqual({ quantity: 1, warning: '' });
  });

  test('an event booth product lowered below 1 keeps the super decision', () => {
    expect(
      verifyUpdatedQuantity({
        serviceTracking: 'event_booth',
        newQuantity: 0,
        superQuantity: 0,
        superWarning: 'removed',
      }),
    ).toEqual({ quantity: 0, warning: 'removed' });
  });

  test('a non-booth product keeps the super decision', () => {
    expect(
      verifyUpdatedQuantity({
        serviceTracking: 'event',
        newQuantity: 5,
        superQuantity: 5,
        superWarning: '',
      }),
    ).toEqual({ quantity: 5, warning: '' });
    expect(
      verifyUpdatedQuantity({
        serviceTracking: null,
        newQuantity: 3,
        superQuantity: 3,
        superWarning: 'warn',
      }),
    ).toEqual({ quantity: 3, warning: 'warn' });
  });

  test('the warning message matches Odoo', () => {
    expect(BOOTH_QUANTITY_CHANGE_WARNING).toBe(
      'You cannot manually change the quantity of an Event Booth product.',
    );
  });
});

describe('prepareOrderLineValues (sale_order.py:39-72)', () => {
  const superValues = { product_id: 7, product_uom_qty: 1 };

  test('no booth ids keeps the super values', () => {
    const result = prepareOrderLineValues({
      values: superValues,
      productId: 7,
      eventBoothPendingIds: null,
      booths: [],
      registrationValues: { contact_name: 'A' },
    });
    expect(result).toEqual(superValues);
    expect(result).not.toBe(superValues);
  });

  test('empty booth ids keeps the super values', () => {
    expect(
      prepareOrderLineValues({
        values: superValues,
        productId: 7,
        eventBoothPendingIds: [],
        booths: [],
        registrationValues: null,
      }),
    ).toEqual(superValues);
  });

  test('adds event_id and registration create commands', () => {
    const result = prepareOrderLineValues({
      values: superValues,
      productId: 7,
      eventBoothPendingIds: [1, 2],
      booths: [
        { id: 1, productId: 7, eventId: 99 },
        { id: 2, productId: 7, eventId: 99 },
      ],
      registrationValues: { contact_name: 'Alice', contact_email: 'a@example.com' },
    });
    expect(result).toEqual({
      product_id: 7,
      product_uom_qty: 1,
      event_id: 99,
      event_booth_registration_ids: [
        { contact_name: 'Alice', contact_email: 'a@example.com', event_booth_id: 1 },
        { contact_name: 'Alice', contact_email: 'a@example.com', event_booth_id: 2 },
      ],
    });
  });

  test('null registration values become an empty payload', () => {
    const result = prepareOrderLineValues({
      values: {},
      productId: 7,
      eventBoothPendingIds: [1],
      booths: [{ id: 1, productId: 7, eventId: 5 }],
      registrationValues: null,
    });
    expect(result.event_booth_registration_ids).toEqual([{ event_booth_id: 1 }]);
  });

  test('a booth product mismatch raises the Odoo message', () => {
    expect(() =>
      prepareOrderLineValues({
        values: superValues,
        productId: 7,
        eventBoothPendingIds: [1, 2],
        booths: [
          { id: 1, productId: 7, eventId: 99 },
          { id: 2, productId: 8, eventId: 99 },
        ],
        registrationValues: null,
      }),
    ).toThrow(BOOTH_PRODUCT_MISMATCH);
    expect(BOOTH_PRODUCT_MISMATCH).toBe("The booth doesn't match with this product.");
  });

  test('does not mutate the super values', () => {
    const values = { a: 1 };
    const result = prepareOrderLineValues({
      values,
      productId: 7,
      eventBoothPendingIds: [1],
      booths: [{ id: 1, productId: 7, eventId: 5 }],
      registrationValues: {},
    });
    expect(values).toEqual({ a: 1 });
    expect(result).not.toBe(values);
  });
});

describe('prepareOrderLineUpdateValues (sale_order.py:75-104)', () => {
  const superValues = { product_uom_qty: 1 };

  test('no booth ids keeps the super values', () => {
    const result = prepareOrderLineUpdateValues({
      values: superValues,
      orderLine: { productId: 7, eventBoothRegistrationIds: [{ id: 50 }] },
      eventBoothPendingIds: null,
      booths: [],
      registrationValues: null,
    });
    expect(result).toEqual(superValues);
  });

  test('replaces existing registrations with delete + create commands', () => {
    const result = prepareOrderLineUpdateValues({
      values: superValues,
      orderLine: { productId: 7, eventBoothRegistrationIds: [{ id: 50 }, { id: 51 }] },
      eventBoothPendingIds: [1, 2],
      booths: [
        { id: 1, productId: 7, eventId: 99 },
        { id: 2, productId: 7, eventId: 99 },
      ],
      registrationValues: { contact_name: 'Alice' },
    });
    expect(result).toEqual({
      product_uom_qty: 1,
      event_booth_registration_ids: [
        { action: 'delete', id: 50 },
        { action: 'delete', id: 51 },
        { action: 'create', values: { contact_name: 'Alice', event_booth_id: 1 } },
        { action: 'create', values: { contact_name: 'Alice', event_booth_id: 2 } },
      ],
    });
  });

  test('a booth product mismatch against the line product raises', () => {
    expect(() =>
      prepareOrderLineUpdateValues({
        values: superValues,
        orderLine: { productId: 7, eventBoothRegistrationIds: [] },
        eventBoothPendingIds: [1],
        booths: [{ id: 1, productId: 999, eventId: 5 }],
        registrationValues: null,
      }),
    ).toThrow(BOOTH_PRODUCT_MISMATCH);
  });

  test('empty existing registrations only creates new ones', () => {
    const result = prepareOrderLineUpdateValues({
      values: {},
      orderLine: { productId: 7, eventBoothRegistrationIds: [] },
      eventBoothPendingIds: [3],
      booths: [{ id: 3, productId: 7, eventId: 5 }],
      registrationValues: { contact_email: 'x@y.z' },
    });
    expect(result.event_booth_registration_ids).toEqual([
      { action: 'create', values: { contact_email: 'x@y.z', event_booth_id: 3 } },
    ]);
  });
});
