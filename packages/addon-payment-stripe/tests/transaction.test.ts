import { describe, expect, test } from 'bun:test';

import {
  classifyStripeStatus,
  extractAmountData,
  planTransactionLookup,
  planTransactionUpdate,
  resolvePaymentMethodCode,
} from '../index';

// Odoo 20 source: addons/payment_stripe/models/payment_transaction.py:300-466
// and models/payment_token.py:17-48.

const USD = { name: 'USD', decimalPlaces: 2 };

describe('planTransactionLookup (payment_transaction.py:300-329)', () => {
  test('a merchant reference is searched by reference', () => {
    expect(planTransactionLookup({ reference: 'TX1' })).toEqual({
      kind: 'reference',
      reference: 'TX1',
    });
  });

  test('a refund update without reference is searched by provider reference', () => {
    expect(
      planTransactionLookup({ event_type: 'charge.refund.updated', object_id: 're_1' }),
    ).toEqual({ kind: 'provider_reference', providerReference: 're_1' });
  });

  test('missing data finds nothing', () => {
    expect(planTransactionLookup({})).toEqual({ kind: 'none' });
    expect(planTransactionLookup({ reference: '' })).toEqual({ kind: 'none' });
    expect(planTransactionLookup({ event_type: 'charge.refund.updated' })).toEqual({
      kind: 'none',
    });
  });
});

describe('classifyStripeStatus (const.py:52-60)', () => {
  test('maps every documented status', () => {
    expect(classifyStripeStatus('requires_action')).toBe('draft');
    expect(classifyStripeStatus('processing')).toBe('pending');
    expect(classifyStripeStatus('requires_capture')).toBe('authorized');
    expect(classifyStripeStatus('succeeded')).toBe('done');
    expect(classifyStripeStatus('canceled')).toBe('cancel');
    expect(classifyStripeStatus('failed')).toBe('error');
  });

  test('missing and unknown statuses are distinguished', () => {
    expect(classifyStripeStatus(null)).toBe('missing');
    expect(classifyStripeStatus('')).toBe('missing');
    expect(classifyStripeStatus('weird')).toBe('unknown');
  });
});

describe('resolvePaymentMethodCode (payment_transaction.py:337-345)', () => {
  test('maps a Stripe code back to the Odoo code', () => {
    expect(resolvePaymentMethodCode({ id: 'pm', type: 'sepa_debit' })).toBe('sepa_direct_debit');
    expect(resolvePaymentMethodCode({ id: 'pm', type: 'card', card: { brand: 'visa' } })).toBe(
      'visa',
    );
  });

  test('duplicated Stripe codes resolve to the last Odoo code, like a dict comprehension', () => {
    expect(resolvePaymentMethodCode({ id: 'pm', type: 'afterpay_clearpay' })).toBe('clearpay');
  });

  test('non-object payment methods resolve to null', () => {
    expect(resolvePaymentMethodCode(null)).toBeNull();
    expect(resolvePaymentMethodCode('pm_1')).toBeNull();
  });

  test('an unmatched code is dropped when the available codes are known', () => {
    const visa = { id: 'pm', type: 'card', card: { brand: 'visa' } };
    expect(resolvePaymentMethodCode(visa, new Set(['card']))).toBeNull();
    expect(resolvePaymentMethodCode(visa, new Set(['visa']))).toBe('visa');
  });
});

describe('planTransactionUpdate (payment_transaction.py:332-392)', () => {
  test('a validation uses the setup intent', () => {
    const plan = planTransactionUpdate(
      { setup_intent: { id: 'seti_1', status: 'succeeded' } },
      'validation',
    );
    expect(plan.providerReference).toBe('seti_1');
    expect(plan.state).toBe('done');
    expect(plan.errorMessage).toBeNull();
  });

  test('a refund uses the refund object', () => {
    const plan = planTransactionUpdate({ refund: { id: 're_1', status: 'succeeded' } }, 'refund');
    expect(plan.providerReference).toBe('re_1');
    expect(plan.state).toBe('done');
  });

  test('a payment uses the payment intent', () => {
    const plan = planTransactionUpdate(
      { payment_intent: { id: 'pi_1', status: 'requires_capture' } },
      'online_direct',
    );
    expect(plan.statusGroup).toBe('authorized');
    expect(plan.state).toBe('authorized');
  });

  test('a draft status keeps the state and still records the reference', () => {
    const plan = planTransactionUpdate(
      { payment_intent: { id: 'pi_1', status: 'requires_action' } },
      'online_direct',
    );
    expect(plan.state).toBeNull();
    expect(plan.providerReference).toBe('pi_1');
  });

  test('the last payment error message is used when present', () => {
    expect(
      planTransactionUpdate(
        {
          payment_intent: {
            id: 'pi_1',
            status: 'requires_payment_method',
            last_payment_error: { message: 'Card declined' },
          },
        },
        'online_direct',
      ).errorMessage,
    ).toBe('Card declined');
  });

  test('a missing last payment error falls back to the customer message', () => {
    expect(
      planTransactionUpdate(
        { payment_intent: { id: 'pi_1', status: 'requires_payment_method' } },
        'online_direct',
      ).errorMessage,
    ).toBe('The customer left the payment page.');
  });

  test('a failed refund errors but keeps done as an allowed state', () => {
    const plan = planTransactionUpdate({ refund: { id: 're_1', status: 'failed' } }, 'refund');
    expect(plan.state).toBe('error');
    expect(plan.extraAllowedStates).toEqual(['done']);
    expect(plan.errorMessage).toBe(
      'The refund did not go through. Please log into your Stripe Dashboard to get more' +
        ' information on that matter, and address any accounting discrepancies.',
    );
  });

  test('a missing status is an error', () => {
    const plan = planTransactionUpdate({ payment_intent: { id: 'pi_1' } }, 'online_direct');
    expect(plan.statusGroup).toBe('missing');
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('Received data with missing intent status.');
  });

  test('an unknown status is classified as an error', () => {
    const plan = planTransactionUpdate(
      { payment_intent: { id: 'pi_1', status: 'weird' } },
      'online_direct',
    );
    expect(plan.statusGroup).toBe('unknown');
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('Received data with invalid intent status: weird.');
  });

  test('the payment method is resolved from the payment data', () => {
    const plan = planTransactionUpdate(
      {
        payment_intent: { id: 'pi_1', status: 'succeeded' },
        payment_method: { id: 'pm_1', type: 'card', card: { brand: 'visa' } },
      },
      'online_direct',
    );
    expect(plan.paymentMethodCode).toBe('visa');
  });
});

describe('extractAmountData (payment_transaction.py:395-413)', () => {
  test('reads the payment intent amount in major units', () => {
    expect(
      extractAmountData(
        { payment_intent: { amount: 1234, currency: 'usd' } },
        'online_direct',
        USD,
      ),
    ).toEqual({ amount: 12.34, currencyCode: 'USD', precisionDigits: null });
  });

  test('reads the refund object for refunds', () => {
    expect(
      extractAmountData(
        { refund: { amount: 500, currency: 'eur' }, payment_intent: { amount: 999 } },
        'refund',
        { name: 'EUR', decimalPlaces: 2 },
      ),
    ).toEqual({ amount: 5, currencyCode: 'EUR', precisionDigits: null });
  });

  test('reports the Stripe decimal override as precision digits', () => {
    expect(
      extractAmountData({ payment_intent: { amount: 1234, currency: 'isk' } }, 'online_direct', {
        name: 'ISK',
        decimalPlaces: 0,
      }),
    ).toEqual({ amount: 12.34, currencyCode: 'ISK', precisionDigits: 2 });
  });
});
