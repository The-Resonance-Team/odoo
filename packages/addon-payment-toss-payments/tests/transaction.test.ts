import { describe, expect, test } from 'bun:test';

import {
  TossPaymentsError,
  extractAmountData,
  extractReference,
  getSpecificProcessingValues,
  planPaymentUpdates,
  resolveReferencePrefix,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_toss_payments/models/payment_transaction.py
// Odoo tests: addons/payment_toss_payments/tests/test_payment_transaction.py

describe('resolveReferencePrefix', () => {
  test('Toss Payments replaces the prefix with the singularized one', () => {
    // _compute_reference (:37-38): prefix = singularize_reference_prefix().
    expect(resolveReferencePrefix('toss_payments', 'INV/2025/1', () => 'tx-20250101000000')).toBe(
      'tx-20250101000000',
    );
  });

  test('Toss Payments ignores a null prefix too', () => {
    expect(resolveReferencePrefix('toss_payments', null, () => 'tx-20250101000000')).toBe(
      'tx-20250101000000',
    );
  });

  test('another provider keeps the prefix and never singularizes', () => {
    let called = false;
    const prefix = resolveReferencePrefix('stripe', 'INV/2025/1', () => {
      called = true;
      return 'tx';
    });
    expect(prefix).toBe('INV/2025/1');
    expect(called).toBe(false);
  });

  test('another provider keeps a null prefix', () => {
    expect(resolveReferencePrefix('stripe', null, () => 'tx')).toBeNull();
  });
});

describe('getSpecificProcessingValues', () => {
  const values = {
    reference: 'tx-1',
    partnerName: 'Jane',
    partnerEmail: 'jane@example.com',
    partnerPhone: '+821012345678',
    baseUrl: 'https://shop.example.com',
    generateAccessToken: (reference: string) => `token-${reference}`,
  };

  test('the order, partner and return URL values are returned', () => {
    // _get_specific_processing_values (:54-68).
    expect(getSpecificProcessingValues(values)).toEqual({
      order_name: 'tx-1',
      partner_name: 'Jane',
      partner_email: 'jane@example.com',
      partner_phone: '+821012345678',
      success_url: 'https://shop.example.com/payment/toss-payments/success?access_token=token-tx-1',
      fail_url: 'https://shop.example.com/payment/toss-payments/failure?access_token=token-tx-1',
    });
  });

  test('a missing partner name and email become empty strings', () => {
    const result = getSpecificProcessingValues({
      ...values,
      partnerName: null,
      partnerEmail: null,
      partnerPhone: null,
    });
    expect(result.partner_name).toBe('');
    expect(result.partner_email).toBe('');
    expect(result.partner_phone).toBeNull();
  });

  test('an access token is generated for each return URL', () => {
    const references: string[] = [];
    getSpecificProcessingValues({
      ...values,
      generateAccessToken: (reference) => {
        references.push(reference);
        return `token-${reference}`;
      },
    });
    expect(references).toEqual(['tx-1', 'tx-1']);
  });
});

describe('extractReference', () => {
  test('the orderId is the transaction reference', () => {
    // _extract_reference (:70-76); Odoo test test_extract_reference_finds_reference.
    expect(extractReference({ orderId: 'tx-1' })).toBe('tx-1');
  });

  test('missing payment data has no reference', () => {
    expect(extractReference({})).toBeNull();
  });
});

describe('planPaymentUpdates', () => {
  test('a DONE payment stores the reference and secret and is done', () => {
    // _apply_updates (:83-92); Odoo tests test_apply_updates_sets_provider_reference,
    // test_apply_updates_sets_payment_secret and test_apply_updates_confirms_transaction.
    expect(planPaymentUpdates({ paymentKey: 'pk', secret: 's', status: 'DONE' }, 'draft')).toEqual({
      providerReference: 'pk',
      paymentSecret: 's',
      state: 'done',
      errorMessage: null,
    });
  });

  test('the EXPIRED status cancels the transaction', () => {
    // PAYMENT_STATUS_MAPPING["canceled"] is "EXPIRED" (const.py:22).
    expect(planPaymentUpdates({ paymentKey: 'pk', status: 'EXPIRED' }, 'draft').state).toBe(
      'canceled',
    );
  });

  test('READY and IN_PROGRESS keep the state', () => {
    // Odoo test test_apply_updates_leaves_incomplete_payment_in_draft.
    for (const status of ['READY', 'IN_PROGRESS']) {
      expect(planPaymentUpdates({ paymentKey: 'pk', status }, 'draft').state).toBe('keep');
    }
  });

  test('a manual CANCELED keeps a done transaction done', () => {
    // (:97-100) refunds are not implemented but dashboard cancellations notify.
    expect(planPaymentUpdates({ paymentKey: 'pk', status: 'CANCELED' }, 'done').state).toBe('keep');
  });

  test('a manual PARTIAL_CANCELED keeps a done transaction done', () => {
    expect(planPaymentUpdates({ paymentKey: 'pk', status: 'PARTIAL_CANCELED' }, 'done').state).toBe(
      'keep',
    );
  });

  test('a CANCELED of a transaction that is not done is an error', () => {
    const plan = planPaymentUpdates({ paymentKey: 'pk', status: 'CANCELED' }, 'draft');
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('Received data with invalid payment status: CANCELED');
  });

  test('an unknown status is an error', () => {
    // (:101-102) _set_error(self.env._("Received data with invalid payment status: %s", status)).
    const plan = planPaymentUpdates({ paymentKey: 'pk', status: 'WHATEVER' }, 'draft');
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('Received data with invalid payment status: WHATEVER');
  });

  test('a missing status is an error and interpolates like Python', () => {
    expect(planPaymentUpdates({ paymentKey: 'pk' }, 'draft').errorMessage).toBe(
      'Received data with invalid payment status: None',
    );
  });

  test('a missing secret is null', () => {
    expect(
      planPaymentUpdates({ paymentKey: 'pk', status: 'DONE' }, 'draft').paymentSecret,
    ).toBeNull();
  });
});

describe('extractAmountData', () => {
  test('a numeric totalAmount and KRW are returned', () => {
    // _extract_amount_data (:104-112); Odoo test
    // test_extract_amount_data_returns_amount_and_currency.
    expect(extractAmountData({ totalAmount: 750 })).toEqual({ amount: 750, currencyCode: 'KRW' });
  });

  test('a numeric string is converted like float()', () => {
    expect(extractAmountData({ totalAmount: '750' }).amount).toBe(750);
    expect(extractAmountData({ totalAmount: '7.5e2' }).amount).toBe(750);
  });

  test('a missing totalAmount raises instead of crashing', () => {
    // Odoo would raise TypeError from float(None).
    expect(() => extractAmountData({})).toThrow(TossPaymentsError);
    expect(() => extractAmountData({ totalAmount: null })).toThrow(TossPaymentsError);
  });

  test('a non-numeric totalAmount raises', () => {
    expect(() => extractAmountData({ totalAmount: '' })).toThrow(TossPaymentsError);
    expect(() => extractAmountData({ totalAmount: 'abc' })).toThrow(TossPaymentsError);
    expect(() => extractAmountData({ totalAmount: true })).toThrow(TossPaymentsError);
  });
});
