import { describe, expect, test } from 'bun:test';

import { formatAmount, roundAmount } from '../index';

// Odoo 20 sources:
//   authorize_request.py _prepare_authorization_transaction_request (str(amount))
//   payment_transaction.py _send_capture_request / _send_refund_request
//     (round(amount, currency.decimal_places))

describe('formatAmount', () => {
  test('an integral float keeps the decimal point like Python str', () => {
    expect(formatAmount(10)).toBe('10.0');
    expect(formatAmount(0)).toBe('0.0');
    expect(formatAmount(100)).toBe('100.0');
  });

  test('a fractional amount keeps its shortest digits', () => {
    expect(formatAmount(10.5)).toBe('10.5');
    expect(formatAmount(0.01)).toBe('0.01');
  });

  test('negative zero is spelled like Python', () => {
    expect(formatAmount(-0)).toBe('-0.0');
  });

  test('a small exponent is padded to two digits', () => {
    expect(formatAmount(1e-7)).toBe('1e-07');
    expect(formatAmount(1.5e-7)).toBe('1.5e-07');
  });

  test('a large exponent keeps its sign', () => {
    expect(formatAmount(1e21)).toBe('1e+21');
  });
});

describe('roundAmount', () => {
  // Expected values are CPython 3.12 round(float, ndigits): half to even on
  // the exact binary value, which is why 2.675 rounds down.
  test('rounds half to even on the exact double', () => {
    expect(roundAmount(0.125, 2)).toBe(0.12);
    expect(roundAmount(1.25, 1)).toBe(1.2);
    expect(roundAmount(10.5, 0)).toBe(10);
  });

  test('rounds a binary value just above the tie up', () => {
    expect(roundAmount(0.135, 2)).toBe(0.14);
    expect(roundAmount(1.35, 1)).toBe(1.4);
  });

  test('matches Python where the decimal spelling is misleading', () => {
    expect(roundAmount(2.675, 2)).toBe(2.67);
    expect(roundAmount(12.345, 2)).toBe(12.35);
    expect(roundAmount(1.005, 2)).toBe(1);
  });

  test('keeps the sign and the ordinary cases', () => {
    expect(roundAmount(1234.5678, 2)).toBe(1234.57);
    expect(roundAmount(-0.125, 2)).toBe(-0.12);
    expect(roundAmount(10, 2)).toBe(10);
  });
});
