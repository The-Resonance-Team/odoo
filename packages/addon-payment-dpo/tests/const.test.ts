import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
} from '../index';

// Transcribed from odoo-old/addons/payment_dpo/const.py:5-17 (pinned
// 67611077d3ee).

describe('PAYMENT_STATUS_MAPPING', () => {
  test('maps every DPO status bucket', () => {
    expect(PAYMENT_STATUS_MAPPING).toEqual({
      pending: ['003', '007'],
      authorized: ['001', '005'],
      done: ['000', '002'],
      cancel: ['900', '901', '902', '903', '904', '950'],
      error: ['801', '802', '803', '804'],
    });
  });

  test('no code belongs to two buckets', () => {
    const all = Object.values(PAYMENT_STATUS_MAPPING).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  test('the addon test payment data is a done code', () => {
    // tests/common.py:85-86 sends "Result": "000" with "ResultExplanation": "Success".
    expect(PAYMENT_STATUS_MAPPING.done).toContain('000');
  });
});

describe('payment method data', () => {
  test('card and mobile are the default primary methods', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES].sort()).toEqual(['card', 'mobile']);
  });

  test('card maps to CC and mobile to MO', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({ card: 'CC', mobile: 'MO' });
  });
});
