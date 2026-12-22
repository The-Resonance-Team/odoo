import { describe, expect, test } from 'bun:test';

import {
  checkConfiguration,
  checkDocumentNumber,
  checkInvalidHsnCode,
  checkLines,
  checkState,
} from '@odoo/addon-l10n-in-ewaybill';

import { makeLine, makePartner } from './fixtures';

describe('checkDocumentNumber', () => {
  test('accepts 1 to 16 characters', () => {
    expect(checkDocumentNumber('INV/18-19/0001')).toEqual([]);
    expect(checkDocumentNumber('x'.repeat(16))).toEqual([]);
  });

  test('rejects empty and longer values', () => {
    const message = ['Document number should be set and not more than 16 characters'];
    expect(checkDocumentNumber('')).toEqual(message);
    expect(checkDocumentNumber(null)).toEqual(message);
    expect(checkDocumentNumber('x'.repeat(17))).toEqual(message);
  });
});

describe('checkState', () => {
  test('only a posted move is accepted', () => {
    expect(checkState(null)).toEqual([]);
    expect(checkState('posted')).toEqual([]);
    expect(checkState('draft')).toEqual(['An E-waybill cannot be generated for a Draft move.']);
    expect(checkState('cancel')).toEqual([
      'An E-waybill cannot be generated for a Cancelled move.',
    ]);
  });
});

describe('checkInvalidHsnCode', () => {
  test('requires a present HSN', () => {
    expect(checkInvalidHsnCode(makeLine({ hsnCode: null }))).toBe(
      'HSN code is not set in product line product_a',
    );
  });

  test('requires 4, 6 or 8 digits', () => {
    expect(checkInvalidHsnCode(makeLine({ hsnCode: '11111' }))).toBe(
      'Invalid HSN Code (11111) in product line product_a',
    );
    expect(checkInvalidHsnCode(makeLine({ hsnCode: '1111' }))).toBeNull();
    expect(checkInvalidHsnCode(makeLine({ hsnCode: '111111' }))).toBeNull();
    expect(checkInvalidHsnCode(makeLine({ hsnCode: '11111111' }))).toBeNull();
  });
});

describe('checkLines', () => {
  test('requires at least one line with a product', () => {
    expect(checkLines([makeLine({ productId: null })])).toEqual([
      'Ensure that at least one line item includes a product.',
    ]);
  });

  test('requires at least one non-service product', () => {
    expect(checkLines([makeLine({ hsnCode: '9983' })])).toEqual([
      "You need at least one product having 'Product Type' as stockable or consumable.",
    ]);
  });

  test('checks the HSN of product lines that have one', () => {
    expect(
      checkLines([
        makeLine({ hsnCode: '1111' }),
        makeLine({ productName: 'bad', hsnCode: '12345', displayType: 'product' }),
        makeLine({ hsnCode: '12345', displayType: 'line_note' }),
      ]),
    ).toEqual(['Invalid HSN Code (12345) in product line bad']);
  });
});

describe('checkConfiguration', () => {
  test('concatenates every check in Odoo order', () => {
    const messages = checkConfiguration({
      partners: [makePartner({ displayName: 'No Country', countryCode: null })],
      documentNumber: '',
      lines: [makeLine({ productId: null })],
      billingPartner: makePartner({ displayName: 'No Treatment', gstTreatment: null }),
      transporter: null,
      mode: '4',
      vehicleNo: 'GJ11AA1234',
      vehicleType: 'R',
      moveState: 'draft',
      shipFromZip: '360001',
      shipToZip: '360001',
      distance: 0,
    });
    expect(messages).toEqual([
      'No Country',
      '- Country is required',
      'Document number should be set and not more than 16 characters',
      'Ensure that at least one line item includes a product.',
      'Set GST Treatment for in No Treatment',
      '- Vehicle type can not be regular when the transportation mode is ship',
      'An E-waybill cannot be generated for a Draft move.',
      'Set a valid distance when the dispatch and delivery pincodes are the same.',
    ]);
  });
});
