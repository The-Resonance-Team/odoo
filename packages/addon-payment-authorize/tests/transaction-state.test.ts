import { describe, expect, test } from 'bun:test';

import {
  extractAmountData,
  extractReference,
  extractTokenValues,
  planApplyUpdates,
  planRefundOutcome,
  specificProcessingValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_authorize/models/payment_transaction.py
// and the addon tests:
//   test_authorize.py test_voiding_confirmed_tx_cancels_it
//   test_authorize.py test_validation_tx_is_tokenized_before_being_voided
//   test_authorize.py test_extract_token_values_maps_fields_correctly
//   test_authorize.py test_amount_validation_is_skipped_*
//   test_refund_flows.py test_voided_refund_tx_is_done
//   test_payment_transaction.py test_search_by_reference_finds_transaction_from_webhook_data

describe('planApplyUpdates', () => {
  test('an approved auth_capture is done', () => {
    const plan = planApplyUpdates({
      response: { x_response_code: '1', x_type: 'auth_capture', x_trans_id: '601' },
      operation: 'online',
    });
    expect(plan.providerReference).toBe('601');
    expect(plan.actions).toEqual([{ type: 'done' }]);
  });

  test('an approved prior_auth_capture is done', () => {
    expect(
      planApplyUpdates({
        response: { x_response_code: '1', x_type: 'prior_auth_capture' },
        operation: 'online',
      }).actions,
    ).toEqual([{ type: 'done' }]);
  });

  test('a tokenized validation is authorized, tokenized, then voided', () => {
    // test_validation_tx_is_tokenized_before_being_voided: the customer profile
    // must be created before the transaction is voided.
    const plan = planApplyUpdates({
      response: { x_response_code: '1', x_type: 'auth_only', x_trans_id: 'test_trans_id' },
      operation: 'validation',
      tokenize: true,
    });
    expect(plan.actions.map((action) => action.type)).toEqual(['authorized', 'tokenize', 'void']);
  });

  test('a non-tokenized validation is authorized then voided', () => {
    expect(
      planApplyUpdates({
        response: { x_response_code: '1', x_type: 'auth_only' },
        operation: 'validation',
      }).actions.map((action) => action.type),
    ).toEqual(['authorized', 'void']);
  });

  test('voiding a confirmed transaction cancels it with done allowed', () => {
    // test_voiding_confirmed_tx_cancels_it.
    const plan = planApplyUpdates({
      response: { x_response_code: '1', x_type: 'void' },
      operation: 'online',
    });
    expect(plan.actions).toEqual([{ type: 'canceled', extraAllowedStates: ['done'] }]);
  });

  test('a voided refund transaction is done', () => {
    // test_voided_refund_tx_is_done: the refund tx was voided because the
    // payment was not settled, so the child transaction is done.
    expect(
      planApplyUpdates({
        response: { x_response_code: '1', x_type: 'void' },
        operation: 'refund',
      }).actions,
    ).toEqual([{ type: 'done' }]);
  });

  test('a refund response is done only for a refund operation', () => {
    expect(
      planApplyUpdates({
        response: { x_response_code: '1', x_type: 'refund' },
        operation: 'refund',
      }).actions,
    ).toEqual([{ type: 'done' }]);
    expect(
      planApplyUpdates({
        response: { x_response_code: '1', x_type: 'refund' },
        operation: 'online',
      }).actions,
    ).toEqual([]);
  });

  test('a declined response is canceled with its reason', () => {
    expect(
      planApplyUpdates({
        response: {
          x_response_code: '2',
          x_response_reason_text: 'This transaction has been declined.',
        },
        operation: 'online',
      }).actions,
    ).toEqual([{ type: 'canceled', stateMessage: 'This transaction has been declined.' }]);
  });

  test('a held response is pending', () => {
    expect(
      planApplyUpdates({ response: { x_response_code: '4' }, operation: 'online' }).actions,
    ).toEqual([{ type: 'pending' }]);
  });

  test('an error or unknown response code sets an error', () => {
    expect(
      planApplyUpdates({
        response: { x_response_code: '3', x_response_reason_text: 'Bad request' },
        operation: 'online',
      }).actions,
    ).toEqual([
      {
        type: 'error',
        message: 'Received data with status code "3" and error code "Bad request".',
      },
    ]);
    expect(planApplyUpdates({ response: {}, operation: 'online' }).actions).toEqual([
      { type: 'error', message: 'Received data with status code "3" and error code "None".' },
    ]);
  });

  test('a numeric response code falls into the error branch like Python', () => {
    // Odoo compares 1 == "1", which is False for an int.
    expect(
      planApplyUpdates({
        response: { x_response_code: 1, x_type: 'auth_capture' },
        operation: 'online',
      }).actions[0],
    ).toEqual({
      type: 'error',
      message: 'Received data with status code "1" and error code "None".',
    });
  });

  test('the payment method code is inverted and lower-cased', () => {
    const plan = planApplyUpdates({
      response: { x_response_code: '1', x_type: 'auth_capture', payment_method_code: 'CreditCard' },
      operation: 'online',
    });
    expect(plan.paymentMethodCode).toBe('card');
  });
});

describe('planRefundOutcome', () => {
  test('a voided payment cancels the refund', () => {
    expect(planRefundOutcome('voided')).toEqual({ action: 'cancel', extraAllowedStates: ['done'] });
  });

  test('an already refunded payment is done', () => {
    expect(planRefundOutcome('refundSettledSuccessfully')).toEqual({ action: 'done' });
    expect(planRefundOutcome('refundPendingSettlement')).toEqual({ action: 'done' });
  });

  test('an authorized payment is voided, a captured one refunded', () => {
    expect(planRefundOutcome('authorizedPendingCapture')).toEqual({ action: 'void' });
    expect(planRefundOutcome('capturedPendingSettlement')).toEqual({ action: 'void' });
    expect(planRefundOutcome('settledSuccessfully')).toEqual({ action: 'refund' });
  });

  test('any other status is an error with its details', () => {
    expect(planRefundOutcome('declined', 'Declined')).toEqual({
      action: 'error',
      message:
        'The transaction is not in a status to be refunded. (status: declined, details: Declined)',
    });
  });
});

describe('extractAmountData', () => {
  test('an errored details response skips the validation', () => {
    // test_amount_validation_is_skipped_when_transaction_details_are_missing.
    expect(extractAmountData({ errCode: 'E00040', errMsg: 'Not found' }, 'USD')).toBeNull();
  });

  test('a missing details response skips the validation', () => {
    // test_amount_validation_is_skipped_when_transaction_details_request_fails.
    expect(extractAmountData(null, 'USD')).toBeNull();
  });

  test('the authorized amount and the provider currency are returned', () => {
    expect(extractAmountData({ transaction: { authAmount: '12.5' } }, 'USD')).toEqual({
      amount: 12.5,
      currencyCode: 'USD',
    });
  });
});

describe('extractTokenValues', () => {
  test('an existing token yields no values', () => {
    expect(
      extractTokenValues({ profileId: '1', paymentProfileId: '2', paymentDetails: '1234' }, true),
    ).toEqual({});
  });

  test('a failed customer profile yields no values', () => {
    expect(extractTokenValues(null, false)).toEqual({});
  });

  test('the profile ids and the payment details are mapped to token fields', () => {
    // test_extract_token_values_maps_fields_correctly.
    expect(
      extractTokenValues(
        { profileId: '987654321', paymentProfileId: '123456789', paymentDetails: '1234' },
        false,
      ),
    ).toEqual({
      payment_details: '1234',
      provider_ref: '123456789',
      authorize_profile: '987654321',
    });
  });
});

describe('extractReference', () => {
  test('the webhook payload invoice number is the transaction reference', () => {
    // test_search_by_reference_finds_transaction_from_webhook_data.
    expect(
      extractReference('authorize', {
        payload: { invoiceNumber: 'INV/2024/0001', id: '601' },
      }),
    ).toBe('INV/2024/0001');
  });

  test('a missing invoice number or another provider is null', () => {
    expect(extractReference('authorize', { payload: {} })).toBeNull();
    expect(extractReference('stripe', { payload: { invoiceNumber: 'X' } })).toBeNull();
  });
});

describe('specificProcessingValues', () => {
  test('the access token is generated from the reference and partner id', () => {
    const calls: [string, number][] = [];
    const values = specificProcessingValues(
      'authorize',
      { reference: 'INV/1', partnerId: 9 },
      (reference, partnerId) => {
        calls.push([reference, partnerId]);
        return 'token';
      },
    );
    expect(values).toEqual({ access_token: 'token' });
    expect(calls).toEqual([['INV/1', 9]]);
  });

  test('another provider keeps the super values', () => {
    expect(
      specificProcessingValues('stripe', { reference: 'INV/1', partnerId: 9 }, () => 'token'),
    ).toBeNull();
  });
});
