import { describe, expect, test } from 'bun:test';

import {
  computeBoothLineNameShort,
  filterCartLinesByPendingBooths,
  prepareBoothOrderLineUpdateValues,
  prepareBoothOrderLineValues,
  verifyBoothQuantityUpdate,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth_sale/models/
// (pinned 67611077d3ee)
//   _compute_name_short               sale_order_line.py:10-14
//   _cart_find_product_line           sale_order.py:11-23
//   _verify_updated_quantity          sale_order.py:25-30
//   _prepare_order_line_values        sale_order.py:32-61
//   _prepare_order_line_update_values sale_order.py:65-88
// Odoo tests: the addon ships HTTP tours only (tests/test_event_booth_sale.py
// and tests/test_website_event_booth_sale_pricelist.py); they do not assert
// these pure branches directly.

const booth = (id: number, productId: number, eventId: number) => ({ id, productId, eventId });

describe('computeBoothLineNameShort (sale_order_line.py:10-14)', () => {
  test('a line without pending booths keeps the parent name', () => {
    expect(computeBoothLineNameShort(undefined, 'Booth Product')).toBe('Booth Product');
  });

  test('a line with a pending booth takes its event name', () => {
    expect(computeBoothLineNameShort('Test Event Booths', 'Booth Product')).toBe(
      'Test Event Booths',
    );
  });

  test('an empty event name is assigned as-is, it does not fall back', () => {
    expect(computeBoothLineNameShort('', 'Booth Product')).toBe('');
  });
});

describe('filterCartLinesByPendingBooths (sale_order.py:11-23)', () => {
  const lines = [
    { lineId: 1, pendingBoothIds: [10, 11] },
    { lineId: 2, pendingBoothIds: [12] },
    { lineId: 3, pendingBoothIds: [] },
  ];

  test('no pending ids leaves the parent lines untouched', () => {
    expect(filterCartLinesByPendingBooths(lines)).toEqual(lines);
    expect(filterCartLinesByPendingBooths(lines, [])).toEqual(lines);
    expect(filterCartLinesByPendingBooths(lines, null)).toEqual(lines);
  });

  test('keeps only the lines holding one of the requested booths', () => {
    expect(filterCartLinesByPendingBooths(lines, [11, 12])).toEqual([lines[0], lines[1]]);
  });

  test('keeps the input order and drops lines without an intersection', () => {
    expect(filterCartLinesByPendingBooths(lines, [99])).toEqual([]);
  });

  test('returns a new array', () => {
    expect(filterCartLinesByPendingBooths(lines)).not.toBe(lines);
  });
});

describe('verifyBoothQuantityUpdate (sale_order.py:25-30)', () => {
  test('an event booth product is clamped to one unit with a warning', () => {
    expect(verifyBoothQuantityUpdate({ serviceTracking: 'event_booth', newQty: 2 })).toEqual({
      quantity: 1,
      warning: 'You cannot manually change the quantity of an Event Booth product.',
    });
  });

  test('one unit or less delegates to the parent', () => {
    expect(verifyBoothQuantityUpdate({ serviceTracking: 'event_booth', newQty: 1 })).toBeNull();
    expect(verifyBoothQuantityUpdate({ serviceTracking: 'event_booth', newQty: 0.5 })).toBeNull();
  });

  test('another service tracking delegates to the parent', () => {
    expect(verifyBoothQuantityUpdate({ serviceTracking: 'event', newQty: 2 })).toBeNull();
    expect(verifyBoothQuantityUpdate({ serviceTracking: false, newQty: 2 })).toBeNull();
    expect(verifyBoothQuantityUpdate({ serviceTracking: undefined, newQty: 2 })).toBeNull();
  });
});

describe('prepareBoothOrderLineValues (sale_order.py:32-61)', () => {
  test('no booth leaves the parent values alone', () => {
    expect(
      prepareBoothOrderLineValues({
        productId: 7,
        booths: [],
        baseValues: { product_id: 7, product_uom_qty: 1 },
      }),
    ).toEqual({ ok: true, values: { product_id: 7, product_uom_qty: 1 } });
  });

  test('a booth of another product is rejected with Odoo UserError text', () => {
    expect(prepareBoothOrderLineValues({ productId: 7, booths: [booth(1, 8, 3)] })).toEqual({
      ok: false,
      error: "The booth doesn't match with this product.",
    });
  });

  test('one mismatch rejects the whole set', () => {
    expect(
      prepareBoothOrderLineValues({ productId: 7, booths: [booth(1, 7, 3), booth(2, 8, 3)] }),
    ).toEqual({ ok: false, error: "The booth doesn't match with this product." });
  });

  test('matching booths add their event and one registration each', () => {
    expect(
      prepareBoothOrderLineValues({
        productId: 7,
        booths: [booth(1, 7, 3), booth(2, 7, 3)],
        registrationValues: { contact_name: 'John Doe' },
        baseValues: { product_id: 7 },
      }),
    ).toEqual({
      ok: true,
      values: {
        product_id: 7,
        event_id: 3,
        event_booth_registration_ids: [
          { operation: 'create', values: { contact_name: 'John Doe', event_booth_id: 1 } },
          { operation: 'create', values: { contact_name: 'John Doe', event_booth_id: 2 } },
        ],
      },
    });
  });

  test('missing registration values create a bare booth registration', () => {
    expect(
      prepareBoothOrderLineValues({
        productId: 7,
        booths: [booth(1, 7, 3)],
        registrationValues: null,
      }),
    ).toEqual({
      ok: true,
      values: {
        event_id: 3,
        event_booth_registration_ids: [{ operation: 'create', values: { event_booth_id: 1 } }],
      },
    });
  });

  test('the parent values are not mutated', () => {
    const baseValues = { product_id: 7 };
    prepareBoothOrderLineValues({ productId: 7, booths: [booth(1, 7, 3)], baseValues });
    expect(baseValues).toEqual({ product_id: 7 });
  });
});

describe('prepareBoothOrderLineUpdateValues (sale_order.py:65-88)', () => {
  test('no booth leaves the parent values alone', () => {
    expect(
      prepareBoothOrderLineUpdateValues({
        productId: 7,
        booths: [],
        existingRegistrationIds: [11],
        baseValues: { product_uom_qty: 2 },
      }),
    ).toEqual({ ok: true, values: { product_uom_qty: 2 } });
  });

  test('a booth of another product is rejected with Odoo UserError text', () => {
    expect(
      prepareBoothOrderLineUpdateValues({
        productId: 7,
        booths: [booth(1, 8, 3)],
        existingRegistrationIds: [],
      }),
    ).toEqual({ ok: false, error: "The booth doesn't match with this product." });
  });

  test('existing registrations are deleted before the new ones are created', () => {
    expect(
      prepareBoothOrderLineUpdateValues({
        productId: 7,
        booths: [booth(3, 7, 4)],
        existingRegistrationIds: [11, 12],
        registrationValues: { contact_email: 'jdoe@example.com' },
        baseValues: { product_uom_qty: 2 },
      }),
    ).toEqual({
      ok: true,
      values: {
        product_uom_qty: 2,
        event_booth_registration_ids: [
          { operation: 'delete', id: 11 },
          { operation: 'delete', id: 12 },
          {
            operation: 'create',
            values: { contact_email: 'jdoe@example.com', event_booth_id: 3 },
          },
        ],
      },
    });
  });

  test('no existing registration means only creates', () => {
    expect(
      prepareBoothOrderLineUpdateValues({
        productId: 7,
        booths: [booth(3, 7, 4)],
        existingRegistrationIds: [],
      }),
    ).toEqual({
      ok: true,
      values: {
        event_booth_registration_ids: [{ operation: 'create', values: { event_booth_id: 3 } }],
      },
    });
  });
});
