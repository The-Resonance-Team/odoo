import { describe, expect, test } from 'bun:test';

import {
  DEMO_SIMULATION_URL,
  buildSimulationPayload,
  demoProviderIsUnavailable,
  providerConfigurationError,
} from '@odoo/addon-payment-demo';

describe('PaymentDemoController (controllers/main.py)', () => {
  test('the simulation URL is the one the form posts to (:7)', () => {
    expect(DEMO_SIMULATION_URL).toBe('/payment/demo/simulate_payment');
  });

  test('the payload carries the processing reference, details and state (:16)', () => {
    expect(buildSimulationPayload({ reference: 'TEST-1' }, '1234', 'pending')).toEqual({
      reference: 'TEST-1',
      payment_details: '1234',
      simulated_state: 'pending',
    });
  });
});

describe('PaymentPortal._create_transaction (controllers/portal.py:20-26)', () => {
  test('an unavailable Demo provider is misconfigured', () => {
    expect(demoProviderIsUnavailable('demo', 7, [7, 8])).toBe(false);
    expect(demoProviderIsUnavailable('demo', 7, [8])).toBe(true);
    expect(demoProviderIsUnavailable('stripe', 7, [])).toBe(false);
  });

  test('the message names the provider (:25)', () => {
    expect(providerConfigurationError('Demo')).toBe('Provider Demo is not properly configured.');
  });
});
