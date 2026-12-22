import { describe, expect, test } from 'bun:test';

import {
  convertStrDatetimeToDate,
  irnEwaybillResponseValues,
  splitOdooWarnings,
  zeroDistanceAlert,
} from '@odoo/addon-l10n-in-ewaybill-irn';

// Source: odoo-old/addons/l10n_in_ewaybill_irn/models/l10n_in_ewaybill.py
// `_generate_ewaybill_by_irn` and the l10n_in_ewaybill helpers it calls
// (Odoo 20 @ 67611077d3ee).

function iso(value: Date | null): string | null {
  return value && value.toISOString();
}

describe('convertStrDatetimeToDate', () => {
  test('parses the documented datetime formats', () => {
    expect(iso(convertStrDatetimeToDate('25/05/2025 11:59:00 PM'))).toBe(
      '2025-05-25T00:00:00.000Z',
    );
    expect(iso(convertStrDatetimeToDate('09/04/2025 23:59:59  '))).toBe('2025-04-09T00:00:00.000Z');
    expect(iso(convertStrDatetimeToDate('2025-05-24 23:59:00'))).toBe('2025-05-24T00:00:00.000Z');
  });

  test('empty and unparseable values are Odoo False', () => {
    expect(convertStrDatetimeToDate('')).toBeNull();
    expect(convertStrDatetimeToDate(null)).toBeNull();
    expect(convertStrDatetimeToDate('not a date')).toBeNull();
    expect(convertStrDatetimeToDate('2025-5-24 23:59:00')).toBeNull();
  });

  test('an out-of-range calendar date is null here (ValueError in Odoo)', () => {
    expect(convertStrDatetimeToDate('2025-02-30 00:00:00')).toBeNull();
  });
});

describe('zeroDistanceAlert', () => {
  test('corrects a zero distance from the pincode alert', () => {
    expect(zeroDistanceAlert(0, { alert: 'Distance between these two pincodes is 12 km' })).toEqual(
      { distance: 12 },
    );
  });

  test('keeps a non-zero distance and ignores a non-positive alert', () => {
    expect(zeroDistanceAlert(20, { alert: 'Distance between these two pincodes is 12' })).toEqual(
      {},
    );
    expect(zeroDistanceAlert(0, { alert: 'Distance between these two pincodes is 0' })).toEqual({});
    expect(zeroDistanceAlert(0, {})).toEqual({});
  });
});

describe('irnEwaybillResponseValues', () => {
  test('maps the IRN response keys to the written values', () => {
    const values = irnEwaybillResponseValues(
      {
        EwbNo: '311000123456',
        EwbDt: '25/05/2025 11:59:00 PM',
        EwbValidTill: '26/05/2025 11:59:00 PM',
      },
      20,
    );
    expect(values.name).toBe('311000123456');
    expect(values.state).toBe('generated');
    expect(values.isSentThroughIrn).toBe(true);
    expect(iso(values.ewaybillDate)).toBe('2025-05-25T00:00:00.000Z');
    expect(iso(values.ewaybillExpiryDate)).toBe('2025-05-26T00:00:00.000Z');
    expect(values.distance).toBeUndefined();
  });

  test('includes the corrected zero distance', () => {
    const values = irnEwaybillResponseValues(
      {
        EwbNo: '1',
        EwbDt: '2025-05-24 23:59:00',
        alert: 'Distance between these two pincodes is 7',
      },
      0,
    );
    expect(values.distance).toBe(7);
  });

  test('a missing EwbDt is null (a KeyError in Odoo)', () => {
    expect(irnEwaybillResponseValues({ EwbNo: '1' }, 20).ewaybillDate).toBeNull();
  });
});

describe('splitOdooWarnings', () => {
  test('splits posted messages from error messages', () => {
    expect(
      splitOdooWarnings({
        odoo_warning: [{ message: 'posted', messagePost: true }, { message: 'blocking' }],
      }),
    ).toEqual({ messagePost: ['posted'], errors: ['blocking'] });
  });

  test('no warnings split into nothing', () => {
    expect(splitOdooWarnings({})).toEqual({ messagePost: [], errors: [] });
  });
});
