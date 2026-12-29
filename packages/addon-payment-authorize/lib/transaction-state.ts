// Pure state decisions of Authorize.Net transactions.
// Source: odoo-old/addons/payment_authorize/models/payment_transaction.py
//   _get_specific_processing_values :19-36
//   _extract_reference :181-190
//   _apply_updates :191-251
//   _extract_amount_data :252-270
//   _extract_token_values :271-295
//   _send_refund_request (status branches) :75-148
// The record writes, the API calls, the tokenization and the post-processing
// stay in the caller; these functions return plans and values.

import { asObject, type JsonObject } from './api';
import {
  resolvePaymentMethodCode,
  transactionStatusGroup,
  type TransactionStatusGroup,
} from './config';

/** One state change Odoo applies in `_apply_updates` (:191-251). */
export type ApplyUpdateAction =
  | { readonly type: 'done' }
  | { readonly type: 'authorized' }
  | { readonly type: 'tokenize' }
  | { readonly type: 'void' }
  | {
      readonly type: 'canceled';
      readonly stateMessage?: string;
      readonly extraAllowedStates?: readonly string[];
    }
  | { readonly type: 'pending' }
  | { readonly type: 'error'; readonly message: string };

/** The ordered state changes plus the updated provider reference and method. */
export interface ApplyUpdatesPlan {
  readonly providerReference: unknown;
  readonly paymentMethodCode: string | null;
  readonly actions: readonly ApplyUpdateAction[];
}

export interface ApplyUpdatesInput {
  readonly response: JsonObject;
  /** The transaction operation: 'validation', 'refund', 'online', ... */
  readonly operation: string;
  readonly tokenize?: boolean;
  readonly paymentMethodMapping?: Readonly<Record<string, string>>;
}

/**
 * `_apply_updates` (:191-251): map the response code to the payment state.
 * The actions keep Odoo's order, so a tokenized validation yields
 * authorized, tokenize, void. Odoo compares the response code to the strings
 * '1', '2' and '4'; a numeric code falls into the error branch, exactly as in
 * Python.
 */
export function planApplyUpdates(input: ApplyUpdatesInput): ApplyUpdatesPlan {
  const response = input.response;
  const providerReference = response.x_trans_id ?? null;
  const paymentMethodCode = resolvePaymentMethodCode(
    String(response.payment_method_code ?? ''),
    input.paymentMethodMapping,
  );
  const actions: ApplyUpdateAction[] = [];
  const statusCode = 'x_response_code' in response ? response.x_response_code : '3';

  if (statusCode === '1') {
    const statusType = String(response.x_type ?? '').toLowerCase();
    if (statusType === 'auth_capture' || statusType === 'prior_auth_capture') {
      actions.push({ type: 'done' });
    } else if (statusType === 'auth_only') {
      actions.push({ type: 'authorized' });
      if (input.tokenize) {
        actions.push({ type: 'tokenize' }); // Tokenize before voiding
      }
      if (input.operation === 'validation') {
        actions.push({ type: 'void' }); // In last step because it processes the response
      }
    } else if (statusType === 'void') {
      if (input.operation === 'validation' || input.operation === 'refund') {
        actions.push({ type: 'done' });
      } else {
        actions.push({ type: 'canceled', extraAllowedStates: ['done'] });
      }
    } else if (statusType === 'refund' && input.operation === 'refund') {
      actions.push({ type: 'done' });
    }
  } else if (statusCode === '2') {
    actions.push({
      type: 'canceled',
      stateMessage:
        response.x_response_reason_text == null
          ? undefined
          : String(response.x_response_reason_text),
    });
  } else if (statusCode === '4') {
    actions.push({ type: 'pending' });
  } else {
    actions.push({
      type: 'error',
      message: `Received data with status code "${statusCode == null ? 'None' : String(statusCode)}" and error code "${response.x_response_reason_text == null ? 'None' : String(response.x_response_reason_text)}".`,
    });
  }

  return { providerReference, paymentMethodCode, actions };
}

/** What `_send_refund_request` does for a transaction status (:75-148). */
export type RefundOutcome =
  | { readonly action: 'cancel'; readonly extraAllowedStates: readonly ['done'] }
  | { readonly action: 'done' }
  | { readonly action: 'void' }
  | { readonly action: 'refund' }
  | { readonly action: 'error'; readonly message: string };

/**
 * `_send_refund_request` (:75-148): a voided payment cancels the refund, an
 * already refunded one is done, an authorized one is voided instead of
 * refunded, a captured one is refunded, and anything else errors.
 */
export function planRefundOutcome(
  txStatus: string | null | undefined,
  detailsMessage?: string | null,
): RefundOutcome {
  const group: TransactionStatusGroup | null = transactionStatusGroup(txStatus);
  if (group === 'voided') {
    return { action: 'cancel', extraAllowedStates: ['done'] };
  }
  if (group === 'refunded') {
    return { action: 'done' };
  }
  if (group === 'authorized') {
    return { action: 'void' };
  }
  if (group === 'captured') {
    return { action: 'refund' };
  }
  return {
    action: 'error',
    message: `The transaction is not in a status to be refunded. (status: ${txStatus ?? ''}, details: ${detailsMessage ?? ''})`,
  };
}

/** True for an error dict produced by `_make_request`. */
function hasApiError(details: JsonObject): boolean {
  return 'errCode' in details || 'errMsg' in details;
}

/**
 * `_extract_amount_data` (:252-270): a missing or errored transaction-details
 * response skips the amount validation (null). Odoo reads the amount as a
 * float and the currency from the provider; both are inputs here.
 */
export function extractAmountData(
  txDetails: JsonObject | null | undefined,
  currencyCode: string | null,
): { readonly amount: number; readonly currencyCode: string | null } | null {
  if (!txDetails || hasApiError(txDetails)) {
    return null;
  }
  const amount = asObject(txDetails.transaction)?.authAmount;
  return { amount: Number(amount), currencyCode };
}

/** The token values `_extract_token_values` (:271-295) writes. */
export interface AuthorizeTokenValues {
  readonly payment_details: string;
  readonly provider_ref: string;
  readonly authorize_profile: string;
}

/**
 * `_extract_token_values` (:271-295): an existing token or a failed customer
 * profile yields no values; otherwise the profile ids and the last four
 * payment digits are mapped to the token fields.
 */
export function extractTokenValues(
  customerProfile: {
    readonly profileId: string;
    readonly paymentProfileId: string;
    readonly paymentDetails: string;
  } | null,
  hasToken: boolean,
): Partial<AuthorizeTokenValues> {
  if (hasToken || !customerProfile) {
    return {};
  }
  return {
    payment_details: customerProfile.paymentDetails,
    provider_ref: customerProfile.paymentProfileId,
    authorize_profile: customerProfile.profileId,
  };
}

/**
 * `_extract_reference` (:181-190): the webhook payload's invoiceNumber. The
 * non-authorize branch calls super() in Odoo and is the caller's.
 */
export function extractReference(providerCode: string, paymentData: JsonObject): string | null {
  if (providerCode !== 'authorize') {
    return null;
  }
  const invoiceNumber = asObject(paymentData.payload)?.invoiceNumber;
  return invoiceNumber == null ? null : String(invoiceNumber);
}

/**
 * `_get_specific_processing_values` (:19-36): Authorize adds the generic access
 * token generated from the reference and the partner id. A non-authorize
 * provider returns null so the caller keeps the super() values.
 */
export function specificProcessingValues(
  providerCode: string,
  processingValues: { readonly reference: string; readonly partnerId: number },
  generateAccessToken: (reference: string, partnerId: number) => string,
): { readonly access_token: string } | null {
  if (providerCode !== 'authorize') {
    return null;
  }
  return {
    access_token: generateAccessToken(processingValues.reference, processingValues.partnerId),
  };
}
