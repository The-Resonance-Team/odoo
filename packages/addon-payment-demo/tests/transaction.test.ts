import { describe, expect, test } from 'bun:test';

import {
  DEMO_ACTION_SIMULATED_STATES,
  FAKE_PROVIDER_REFERENCE,
  actionPaymentData,
  captureRequestData,
  demoPaymentErrorMessage,
  extractTokenValues,
  paymentRequestData,
  planApplyUpdates,
  planDemoAction,
  refundRequestData,
  skipsAmountValidation,
  stateAfterSimulatedState,
  voidRequestData,
} from '@odoo/addon-payment-demo';

const paymentData = {
  reference: 'TEST',
  payment_details: '1234',
  simulated_state: 'done',
};

describe('_apply_updates (models/payment_transaction.py:111-143)', () => {
  test('a pending simulated state sets the transaction pending (test:12-18)', () => {
    expect(planApplyUpdates({ ...paymentData, simulated_state: 'pending' }).state).toBe('pending');
  });

  test('a successful payment is authorized when manual capture is enabled (test:20-27)', () => {
    expect(planApplyUpdates(paymentData, { captureManually: true }).state).toBe('authorized');
  });

  test('a successful payment is done without manual capture (test:29-36)', () => {
    expect(planApplyUpdates(paymentData).state).toBe('done');
  });

  test('a cancel simulated state cancels the transaction (test:38-46)', () => {
    expect(planApplyUpdates({ ...paymentData, simulated_state: 'cancel' }).state).toBe('cancel');
  });

  test('an error simulated state puts the transaction in error (test:48-57)', () => {
    const plan = planApplyUpdates({ ...paymentData, simulated_state: 'error' });
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('You selected the following demo payment status: error');
  });

  test('an unknown simulated state is an error too (:142-143)', () => {
    expect(planApplyUpdates({ ...paymentData, simulated_state: 'weird' }).state).toBe('error');
  });

  test('the transaction is tokenized when requested (test:59-67)', () => {
    expect(planApplyUpdates(paymentData, { tokenize: true }).tokenize).toBe(true);
    expect(planApplyUpdates(paymentData).tokenize).toBe(false);
  });

  test('the provider reference is demo-<reference> (:117)', () => {
    expect(planApplyUpdates(paymentData).providerReference).toBe('demo-TEST');
  });

  test('a manual capture is done even when capture_manually is set (:132-139)', () => {
    expect(
      planApplyUpdates({ ...paymentData, manual_capture: true }, { captureManually: true }).state,
    ).toBe('done');
  });

  test('a refund operation is done even when capture_manually is set (:135)', () => {
    expect(
      planApplyUpdates(paymentData, { captureManually: true, operation: 'refund' }).state,
    ).toBe('done');
  });

  test('stateAfterSimulatedState is the same branch without the plan (:128-143)', () => {
    expect(stateAfterSimulatedState('pending')).toBe('pending');
    expect(stateAfterSimulatedState('done')).toBe('done');
    expect(stateAfterSimulatedState('cancel')).toBe('cancel');
    expect(stateAfterSimulatedState('error')).toBe('error');
  });

  test('the error message names the simulated state (:143)', () => {
    expect(demoPaymentErrorMessage('error')).toBe(
      'You selected the following demo payment status: error',
    );
  });
});

describe('the _send_*_request overrides (:74-109)', () => {
  test('a payment request takes the token simulated state (:79-80)', () => {
    expect(paymentRequestData('TEST', 'pending')).toEqual({
      reference: 'TEST',
      simulated_state: 'pending',
    });
  });

  test('a capture request is a manual done (:88-92)', () => {
    expect(captureRequestData('TEST')).toEqual({
      reference: 'TEST',
      simulated_state: 'done',
      manual_capture: true,
    });
  });

  test('a void request cancels (:100)', () => {
    expect(voidRequestData('TEST')).toEqual({ reference: 'TEST', simulated_state: 'cancel' });
  });

  test('a refund request is done (:108)', () => {
    expect(refundRequestData('TEST')).toEqual({ reference: 'TEST', simulated_state: 'done' });
  });

  test('the token state propagates to the transaction state (test:69-82)', () => {
    for (const state of ['pending', 'done', 'cancel', 'error']) {
      const plan = planApplyUpdates(paymentRequestData('TEST', state));
      expect(plan.state).toBe(state);
    }
  });
});

describe('_extract_token_values (models/payment_transaction.py:151-165)', () => {
  test('the simulated state and details are stored on the token (test:69-82)', () => {
    for (const state of ['pending', 'done', 'cancel', 'error']) {
      expect(
        extractTokenValues('draft', { simulated_state: state, payment_details: '1234' }),
      ).toEqual({
        payment_details: '1234',
        provider_ref: FAKE_PROVIDER_REFERENCE,
        demo_simulated_state: state,
      });
    }
    expect(FAKE_PROVIDER_REFERENCE).toBe('fake provider reference');
  });

  test('a done or authorized transaction returns no token values (:156-158)', () => {
    const data = { simulated_state: 'done', payment_details: '1234' };
    expect(extractTokenValues('done', data)).toEqual({});
    expect(extractTokenValues('authorized', data)).toEqual({});
  });
});

describe('_extract_amount_data (models/payment_transaction.py:145-149)', () => {
  test('Demo skips the amount validation', () => {
    expect(skipsAmountValidation('demo')).toBe(true);
    expect(skipsAmountValidation('stripe')).toBe(false);
  });
});

describe('the header actions (models/payment_transaction.py:15-70)', () => {
  test('each button maps to its simulated state (:27,46,65)', () => {
    expect(DEMO_ACTION_SIMULATED_STATES).toEqual({
      setDone: 'done',
      setCanceled: 'cancel',
      setError: 'error',
    });
    expect(actionPaymentData('TEST', 'setDone')).toEqual({
      reference: 'TEST',
      simulated_state: 'done',
    });
    expect(actionPaymentData('TEST', 'setCanceled')).toEqual({
      reference: 'TEST',
      simulated_state: 'cancel',
    });
    expect(actionPaymentData('TEST', 'setError')).toEqual({
      reference: 'TEST',
      simulated_state: 'error',
    });
  });

  test('the safe-write context and the immediate post-process (:28-32)', () => {
    expect(planDemoAction('TEST', 'setDone')).toEqual({
      paymentData: { reference: 'TEST', simulated_state: 'done' },
      context: { payment_safe_write: true },
      postProcessImmediately: true,
    });
  });
});
