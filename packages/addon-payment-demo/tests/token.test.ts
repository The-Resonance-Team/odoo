import { describe, expect, test } from 'bun:test';

import {
  DEMO_SIMULATED_STATES,
  DEMO_SIMULATED_STATE_SELECTION,
  tokenDisplayNameShouldPad,
} from '@odoo/addon-payment-demo';

describe('payment.token (models/payment_token.py)', () => {
  test('demo_simulated_state keeps the four values and labels (:9-18)', () => {
    expect(DEMO_SIMULATED_STATE_SELECTION).toEqual([
      ['pending', 'Pending'],
      ['done', 'Confirmed'],
      ['cancel', 'Canceled'],
      ['error', 'Error'],
    ]);
    expect(DEMO_SIMULATED_STATES).toEqual(['pending', 'done', 'cancel', 'error']);
  });

  test('_build_display_name disables padding only for Demo (:20-33)', () => {
    expect(tokenDisplayNameShouldPad('demo')).toBe(false);
    expect(tokenDisplayNameShouldPad('stripe')).toBe(true);
  });
});
