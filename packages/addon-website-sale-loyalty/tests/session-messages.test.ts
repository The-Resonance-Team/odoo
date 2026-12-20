import { describe, expect, test } from 'bun:test';

import {
  PROMO_CODE_ERROR_KEY,
  PROMO_CODE_SUCCESS_KEY,
  takePromoCodeError,
  takePromoCodeSuccessMessage,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/sale_order.py
// get_promo_code_error (162-168) and get_promo_code_success_message (170-176).

describe('takePromoCodeError (sale_order.py:162-168)', () => {
  test('the error is returned and removed by default', () => {
    const session = new Map([[PROMO_CODE_ERROR_KEY, 'Invalid code']]);
    expect(takePromoCodeError(session)).toBe('Invalid code');
    expect(session.has(PROMO_CODE_ERROR_KEY)).toBe(false);
  });

  test('the error is kept when not deleting', () => {
    const session = new Map([[PROMO_CODE_ERROR_KEY, 'Invalid code']]);
    expect(takePromoCodeError(session, false)).toBe('Invalid code');
    expect(session.get(PROMO_CODE_ERROR_KEY)).toBe('Invalid code');
  });

  test('no error is null', () => {
    expect(takePromoCodeError(new Map())).toBeNull();
  });
});

describe('takePromoCodeSuccessMessage (sale_order.py:170-176)', () => {
  test('the successful code is returned and removed by default', () => {
    const session = new Map([[PROMO_CODE_SUCCESS_KEY, 'ABC']]);
    expect(takePromoCodeSuccessMessage(session)).toBe('ABC');
    expect(session.has(PROMO_CODE_SUCCESS_KEY)).toBe(false);
  });

  test('the code is kept when not deleting', () => {
    const session = new Map([[PROMO_CODE_SUCCESS_KEY, 'ABC']]);
    expect(takePromoCodeSuccessMessage(session, false)).toBe('ABC');
    expect(session.get(PROMO_CODE_SUCCESS_KEY)).toBe('ABC');
  });

  test('no code is null', () => {
    expect(takePromoCodeSuccessMessage(new Map())).toBeNull();
  });
});
