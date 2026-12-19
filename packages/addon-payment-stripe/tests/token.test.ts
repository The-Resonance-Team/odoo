import { describe, expect, test } from 'bun:test';

import { extractTokenValues, planLegacyTokenMigration } from '../index';

// Odoo 20 source: addons/payment_stripe/models/payment_transaction.py:416-466
// and models/payment_token.py:17-48.

describe('extractTokenValues (payment_transaction.py:416-466)', () => {
  test('a direct payment extracts the card last4 and mandate', () => {
    expect(
      extractTokenValues(
        {
          payment_intent: {
            customer: 'cus_1',
            charges: {
              data: [
                {
                  payment_method_details: {
                    type: 'card',
                    card: { mandate: 'mandate_1' },
                  },
                },
              ],
            },
          },
          payment_method: { id: 'pm_1', type: 'card', card: { last4: '4242' } },
        },
        'online_direct',
      ),
    ).toEqual({
      kind: 'token',
      values: {
        paymentDetails: '4242',
        providerRef: 'cus_1',
        stripePaymentMethod: 'pm_1',
        stripeMandate: 'mandate_1',
      },
    });
  });

  test('a validation uses the setup intent customer', () => {
    expect(
      extractTokenValues(
        {
          setup_intent: { customer: 'cus_2' },
          payment_method: { id: 'pm_2', type: 'card', card: { last4: '1111' } },
        },
        'validation',
      ),
    ).toEqual({
      kind: 'token',
      values: {
        paymentDetails: '1111',
        providerRef: 'cus_2',
        stripePaymentMethod: 'pm_2',
        stripeMandate: null,
      },
    });
  });

  test('a payment method without detail for its type needs a fetch', () => {
    expect(
      extractTokenValues(
        {
          setup_intent: { customer: 'cus_2' },
          payment_method: { id: 'pm_2', type: 'sepa_debit' },
        },
        'validation',
      ),
    ).toEqual({ kind: 'fetch_payment_method', customerId: 'cus_2' });
  });

  test('a missing payment method extracts nothing', () => {
    expect(extractTokenValues({ setup_intent: { customer: 'cus_2' } }, 'validation')).toEqual({
      kind: 'missing_payment_method',
    });
  });
});

describe('planLegacyTokenMigration (payment_token.py:17-48)', () => {
  test('the first payment method is converted', () => {
    expect(planLegacyTokenMigration({ data: [{ id: 'pm_1' }, { id: 'pm_2' }] })).toEqual({
      kind: 'converted',
      paymentMethodId: 'pm_1',
    });
  });

  test('no payment method is an error', () => {
    expect(planLegacyTokenMigration({ data: [] })).toEqual({
      kind: 'error',
      message: 'Unable to convert payment token to new API.',
    });
    expect(planLegacyTokenMigration({})).toEqual({
      kind: 'error',
      message: 'Unable to convert payment token to new API.',
    });
  });
});
