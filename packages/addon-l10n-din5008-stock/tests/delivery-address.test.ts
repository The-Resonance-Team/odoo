import { describe, expect, test } from 'bun:test';

import {
  DELIVERY_ADDRESS_CONTACT_FIELDS,
  deliverySlipAddressPlan,
  mainAddressPartnerId,
  shouldPrintDeliveryAddress,
} from '../index';

function picking(overrides: Record<string, unknown> = {}) {
  return {
    model: 'stock.picking',
    pickingTypeCode: 'outgoing',
    partnerId: 7,
    movePartnerIds: [12],
    ...overrides,
  };
}

describe('should print delivery address', () => {
  test('an outgoing picking with a first move partner prints it', () => {
    expect(shouldPrintDeliveryAddress(picking())).toBe(true);
  });

  test('only the first move partner is read', () => {
    expect(
      shouldPrintDeliveryAddress(picking({ partnerId: null, movePartnerIds: [null, 12] })),
    ).toBe(false);
  });

  test('the picking partner is the fallback when the first move has none', () => {
    expect(shouldPrintDeliveryAddress(picking({ movePartnerIds: [null] }))).toBe(true);
  });

  test('no moves never prints, even with a picking partner', () => {
    expect(shouldPrintDeliveryAddress(picking({ movePartnerIds: [] }))).toBe(false);
    expect(shouldPrintDeliveryAddress(picking({ movePartnerIds: undefined }))).toBe(false);
  });

  test('no partner at all never prints', () => {
    expect(shouldPrintDeliveryAddress(picking({ partnerId: null, movePartnerIds: [null] }))).toBe(
      false,
    );
  });

  test('only an outgoing operation prints', () => {
    expect(shouldPrintDeliveryAddress(picking({ pickingTypeCode: 'incoming' }))).toBe(false);
    expect(shouldPrintDeliveryAddress(picking({ pickingTypeCode: 'internal' }))).toBe(false);
    expect(shouldPrintDeliveryAddress(picking({ pickingTypeCode: null }))).toBe(false);
  });
});

describe('main address partner', () => {
  test('the first move partner when the delivery address prints', () => {
    expect(mainAddressPartnerId(picking())).toBe(12);
  });

  test('empty when only the picking partner made the decision true', () => {
    expect(mainAddressPartnerId(picking({ movePartnerIds: [null] }))).toBeNull();
  });

  test('the picking partner when it does not print', () => {
    expect(mainAddressPartnerId(picking({ pickingTypeCode: 'incoming' }))).toBe(7);
  });

  test('empty when no partner is set', () => {
    expect(mainAddressPartnerId(picking({ partnerId: null, movePartnerIds: [] }))).toBeNull();
  });
});

describe('delivery slip address plan', () => {
  test('another model leaves the base layout address untouched', () => {
    expect(deliverySlipAddressPlan({ model: 'sale.order', partnerId: 7 })).toEqual({
      showOverride: false,
      partnerId: null,
      contactFields: DELIVERY_ADDRESS_CONTACT_FIELDS,
      noMarker: true,
    });
  });

  test('no record leaves the base layout address untouched', () => {
    expect(deliverySlipAddressPlan(null).showOverride).toBe(false);
    expect(deliverySlipAddressPlan(undefined).showOverride).toBe(false);
  });

  test('an outgoing picking shows the first move partner', () => {
    expect(deliverySlipAddressPlan(picking())).toEqual({
      showOverride: true,
      partnerId: 12,
      contactFields: ['address', 'name', 'phone'],
      noMarker: true,
    });
  });

  test('a non-outgoing picking still shows its own partner', () => {
    expect(deliverySlipAddressPlan(picking({ pickingTypeCode: 'incoming' }))).toEqual({
      showOverride: true,
      partnerId: 7,
      contactFields: DELIVERY_ADDRESS_CONTACT_FIELDS,
      noMarker: true,
    });
  });

  test('an outgoing picking with only a picking partner shows an empty address', () => {
    const plan = deliverySlipAddressPlan(picking({ movePartnerIds: [null] }));
    expect(plan.showOverride).toBe(true);
    expect(plan.partnerId).toBeNull();
  });

  test('a picking without partner or moves shows nothing', () => {
    const plan = deliverySlipAddressPlan(picking({ partnerId: null, movePartnerIds: [] }));
    expect(plan.showOverride).toBe(false);
    expect(plan.partnerId).toBeNull();
  });
});
