import { describe, expect, test } from 'bun:test';

import {
  createEwaybillPlan,
  missingHsnProductNames,
  pickingEwaybillName,
  pickingUnlinkError,
} from '@odoo/addon-l10n-in-ewaybill-stock';

describe('missingHsnProductNames', () => {
  test('distinct products without an HSN code, in first-seen order', () => {
    expect(
      missingHsnProductNames([
        { id: 2, name: 'product_b', hsnCode: null },
        { id: 1, name: 'product_a', hsnCode: '111111' },
        { id: 2, name: 'product_b', hsnCode: null },
        { id: 3, name: 'product_c', hsnCode: '' },
      ]),
    ).toEqual(['product_b', 'product_c']);
  });
});

describe('createEwaybillPlan', () => {
  test('a missing HSN code is reported before an existing e-waybill', () => {
    expect(
      createEwaybillPlan({
        missingHsnProductNames: ['product_a', 'product_b'],
        hasExistingEwaybill: true,
        pickingTypeCode: 'outgoing',
      }),
    ).toEqual({
      ok: false,
      error: 'Please set HSN code in below products: \nproduct_a\nproduct_b',
    });
  });

  test('an existing e-waybill blocks creation', () => {
    expect(
      createEwaybillPlan({
        missingHsnProductNames: [],
        hasExistingEwaybill: true,
        pickingTypeCode: 'outgoing',
      }),
    ).toEqual({ ok: false, error: 'Ewaybill already created for this picking.' });
  });

  test('an incoming transfer gets the sales-return type, others the "others" type', () => {
    expect(
      createEwaybillPlan({
        missingHsnProductNames: [],
        hasExistingEwaybill: false,
        pickingTypeCode: 'incoming',
      }),
    ).toEqual({
      ok: true,
      typeXmlId: 'l10n_in_ewaybill_stock.type_delivery_challan_sub_sales_return',
    });
    expect(
      createEwaybillPlan({
        missingHsnProductNames: [],
        hasExistingEwaybill: false,
        pickingTypeCode: 'outgoing',
      }),
    ).toEqual({
      ok: true,
      typeXmlId: 'l10n_in_ewaybill_stock.type_delivery_challan_sub_others',
    });
  });
});

describe('pickingEwaybillName', () => {
  test('an Indian picking shows the number of a challan or generated e-waybill', () => {
    const base = { countryCode: 'IN', ewaybillName: '1234' };
    expect(pickingEwaybillName({ ...base, ewaybillState: 'challan' })).toBe('1234');
    expect(pickingEwaybillName({ ...base, ewaybillState: 'generated' })).toBe('1234');
    expect(pickingEwaybillName({ ...base, ewaybillState: 'pending' })).toBeNull();
    expect(pickingEwaybillName({ ...base, ewaybillState: 'cancel' })).toBeNull();
    expect(pickingEwaybillName({ ...base, ewaybillState: null })).toBeNull();
  });

  test('a non-Indian picking never shows a number', () => {
    expect(
      pickingEwaybillName({
        countryCode: 'VN',
        ewaybillState: 'generated',
        ewaybillName: '1234',
      }),
    ).toBeNull();
  });
});

describe('pickingUnlinkError', () => {
  test('a picking with a generated e-waybill or challan cannot be deleted', () => {
    expect(
      pickingUnlinkError([
        { name: 'WH/OUT/0001', ewaybillStates: ['pending'] },
        { name: 'WH/OUT/0002', ewaybillStates: ['challan'] },
        { name: 'WH/OUT/0003', ewaybillStates: ['cancel', 'generated'] },
      ]),
    ).toBe(
      'This documents (WH/OUT/0002, WH/OUT/0003) cannot be deleted since it already has a generated E-waybill / Challan.',
    );
  });

  test('no generated e-waybill means the unlink proceeds', () => {
    expect(
      pickingUnlinkError([
        { name: 'WH/OUT/0001', ewaybillStates: ['pending'] },
        { name: 'WH/OUT/0002', ewaybillStates: [] },
      ]),
    ).toBeNull();
  });
});
