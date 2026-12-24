// Pure port of the Odoo 20 payment_demo transaction decisions
// (models/payment_transaction.py). The record writes, the _tokenize and
// _set_* state setters and the processing cron stay with the caller; the
// functions below decide what those calls receive.
//
// Sources:
//   odoo-old/addons/payment_demo/models/payment_transaction.py:15-165

import { isDemoProvider } from './provider';

/** The payment data the Demo flows hand to _record or _process. */
export interface DemoPaymentData {
  readonly reference: string;
  readonly simulated_state: string;
  readonly payment_details?: string;
  readonly manual_capture?: boolean;
}

/** The header buttons that force a transaction state (:15-70). */
export type DemoAction = 'setDone' | 'setCanceled' | 'setError';

/** The simulated state each header button forces (:27,46,65). */
export const DEMO_ACTION_SIMULATED_STATES: Readonly<Record<DemoAction, string>> = {
  setDone: 'done',
  setCanceled: 'cancel',
  setError: 'error',
};

/** The payment data one header button processes. */
export function actionPaymentData(reference: string, action: DemoAction): DemoPaymentData {
  return { reference, simulated_state: DEMO_ACTION_SIMULATED_STATES[action] };
}

/** What a header button does besides building the data (:28-32,47-51,66-70). */
export interface DemoActionPlan {
  readonly paymentData: DemoPaymentData;
  /** with_context(payment_safe_write=True): no API call was made, safe to replay. */
  readonly context: { readonly payment_safe_write: true };
  /** _try_post_process() runs immediately, skipping the processing cron. */
  readonly postProcessImmediately: true;
}

export function planDemoAction(reference: string, action: DemoAction): DemoActionPlan {
  return {
    paymentData: actionPaymentData(reference, action),
    context: { payment_safe_write: true },
    postProcessImmediately: true,
  };
}

/** _send_payment_request (:74-81): the token simulated state drives the payment. */
export function paymentRequestData(
  reference: string,
  tokenSimulatedState: string,
): DemoPaymentData {
  return { reference, simulated_state: tokenSimulatedState };
}

/** _send_capture_request (:83-93): a manual capture is always a successful one. */
export function captureRequestData(reference: string): DemoPaymentData {
  return { reference, simulated_state: 'done', manual_capture: true };
}

/** _send_void_request (:95-101). */
export function voidRequestData(reference: string): DemoPaymentData {
  return { reference, simulated_state: 'cancel' };
}

/** _send_refund_request (:103-109). */
export function refundRequestData(reference: string): DemoPaymentData {
  return { reference, simulated_state: 'done' };
}

/** The Odoo transaction states the Demo updates can reach (:129-143). */
export type DemoTransactionState = 'pending' | 'authorized' | 'done' | 'cancel' | 'error';

export interface StateDecisionOptions {
  readonly captureManually?: boolean;
  readonly manualCapture?: boolean;
  /** The transaction operation; the field default is online. */
  readonly operation?: string;
}

/** The state branch of _apply_updates (:128-143). */
export function stateAfterSimulatedState(
  simulatedState: string,
  options: StateDecisionOptions = {},
): DemoTransactionState {
  switch (simulatedState) {
    case 'pending':
      return 'pending';
    case 'done':
      if (
        (options.captureManually ?? false) &&
        !(options.manualCapture ?? false) &&
        (options.operation ?? 'online') !== 'refund'
      ) {
        return 'authorized';
      }
      return 'done';
    case 'cancel':
      return 'cancel';
    default:
      return 'error';
  }
}

/** The _set_error message (:143). */
export function demoPaymentErrorMessage(simulatedState: string): string {
  return 'You selected the following demo payment status: ' + simulatedState;
}

export interface ApplyUpdatesOptions extends StateDecisionOptions {
  readonly tokenize?: boolean;
}

/** Everything _apply_updates decides before it writes (:111-143). */
export interface ApplyUpdatesPlan {
  readonly providerReference: string;
  readonly tokenize: boolean;
  readonly state: DemoTransactionState;
  readonly errorMessage: string | null;
}

export function planApplyUpdates(
  paymentData: DemoPaymentData,
  options: ApplyUpdatesOptions = {},
): ApplyUpdatesPlan {
  const state = stateAfterSimulatedState(paymentData.simulated_state, {
    ...options,
    manualCapture: paymentData.manual_capture,
  });
  return {
    providerReference: 'demo-' + paymentData.reference,
    tokenize: options.tokenize ?? false,
    state,
    errorMessage: state === 'error' ? demoPaymentErrorMessage(paymentData.simulated_state) : null,
  };
}

/** _extract_amount_data (:145-149): true when the amount validation is skipped. */
export function skipsAmountValidation(providerCode: string): boolean {
  return isDemoProvider(providerCode);
}

/** The token values _extract_token_values builds (:160-165). */
export interface DemoTokenValues {
  readonly payment_details: string;
  readonly provider_ref: string;
  readonly demo_simulated_state: string;
}

/** The provider reference stored on a Demo token (:163). */
export const FAKE_PROVIDER_REFERENCE = 'fake provider reference';

/**
 * _extract_token_values (:151-165): the values to merge into the token, or an
 * empty object when the transaction is already done or authorized.
 */
export function extractTokenValues(
  currentState: string,
  paymentData: Required<Pick<DemoPaymentData, 'simulated_state' | 'payment_details'>>,
): DemoTokenValues | Record<string, never> {
  if (currentState === 'done' || currentState === 'authorized') {
    return {};
  }
  return {
    payment_details: paymentData.payment_details,
    provider_ref: FAKE_PROVIDER_REFERENCE,
    demo_simulated_state: paymentData.simulated_state,
  };
}
