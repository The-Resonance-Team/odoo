import { describe, expect, test } from 'bun:test';

import {
  ACCEPTED_EDI_STATES,
  hasSettleOrDepositLine,
  isNotLegal,
  isSaCompany,
  posDataFields,
} from '@odoo/addon-l10n-sa-edi-pos';

describe('isSaCompany (pos_order.js:15-17)', () => {
  test('SA is a Saudi company', () => {
    expect(isSaCompany('SA')).toBe(true);
  });

  test('another country is not', () => {
    expect(isSaCompany('AE')).toBe(false);
  });

  test('a missing country is not Saudi', () => {
    expect(isSaCompany(null)).toBe(false);
    expect(isSaCompany(undefined)).toBe(false);
  });
});

describe('posDataFields (res_company.py:7-14)', () => {
  test('appends the four ZATCA identification fields to the inherited list', () => {
    expect(posDataFields(['name', 'vat'])).toEqual([
      'name',
      'vat',
      'l10n_sa_edi_building_number',
      'l10n_sa_edi_plot_identification',
      'l10n_sa_edi_additional_identification_scheme',
      'l10n_sa_edi_additional_identification_number',
    ]);
  });

  test('appends them even when the base list is empty', () => {
    expect(posDataFields([])).toHaveLength(4);
  });

  test('does not mutate the input', () => {
    const base = ['name'];
    posDataFields(base);
    expect(base).toEqual(['name']);
  });
});

describe('isNotLegal (pos_order.js:52-57, pos_order_receipt.py:12)', () => {
  test('an accepted document with a QR code is legal', () => {
    expect(isNotLegal('qr', 'accepted')).toBe(false);
  });

  test('an accepted-with-warning document with a QR code is legal', () => {
    expect(isNotLegal('qr', 'warning')).toBe(false);
  });

  test('no QR code is not legal even when accepted', () => {
    expect(isNotLegal(null, 'accepted')).toBe(true);
    expect(isNotLegal(undefined, 'accepted')).toBe(true);
  });

  test('an empty QR string is not legal', () => {
    expect(isNotLegal('', 'accepted')).toBe(true);
  });

  test('every other EDI state is not legal', () => {
    for (const state of ['rejected', 'error', 'unknown', 'to_send', null, undefined]) {
      expect(isNotLegal('qr', state)).toBe(true);
    }
  });

  test('the accepted states are exactly accepted and warning', () => {
    expect([...ACCEPTED_EDI_STATES]).toEqual(['accepted', 'warning']);
  });
});

describe('hasSettleOrDepositLine (pos_order.py:10-18, account_move.py:14-22)', () => {
  test('without the pos_settle_due method the answer is false', () => {
    expect(hasSettleOrDepositLine({ methodAvailable: false, lines: [true, true] })).toBe(false);
  });

  test('one settlement or deposit line is enough', () => {
    expect(hasSettleOrDepositLine({ methodAvailable: true, lines: [false, true] })).toBe(true);
  });

  test('no settlement line is false', () => {
    expect(hasSettleOrDepositLine({ methodAvailable: true, lines: [false, false] })).toBe(false);
  });

  test('an order without lines is false', () => {
    expect(hasSettleOrDepositLine({ methodAvailable: true, lines: [] })).toBe(false);
  });
});
