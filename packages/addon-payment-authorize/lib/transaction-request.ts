// Pure request preparation for Authorize.Net transactions.
// Source: odoo-old/addons/payment_authorize/models/authorize_request.py
//   _prepare_authorization_transaction_request :166-202
//   authorize :203-219
//   auth_and_capture :220-244
//   _prepare_tx_data :245-263
//   capture :278-302
//   void :303-321
//   refund :322-362
// The recordset reads, the HTTP calls and the DML stay in the caller; the
// transaction is plain data here.

import {
  apiCall,
  asArray,
  asObject,
  formatApiResponse,
  type ApiCall,
  type FormattedApiResponse,
  type JsonObject,
} from './api';
import { formatAmount } from './amount';
import { PaymentAuthorizeError } from './errors';

/** The token fields the transaction request reads (payment.token). */
export interface AuthorizeTokenLike {
  readonly authorizeProfile: string;
  readonly providerRef: string;
}

/** The payment.transaction fields the authorization request reads. */
export interface AuthorizeTransactionLike {
  readonly amount: number;
  readonly reference: string;
  readonly partnerName: string;
  readonly partnerEmail?: string | null;
  readonly partnerAddress?: string | null;
  readonly partnerCity?: string | null;
  readonly partnerStateName?: string | null;
  readonly partnerZip?: string | null;
  readonly partnerCountryName?: string | null;
  readonly partnerIsCompany: boolean;
  readonly customerIpAddress: string;
}

/** The billTo/email part of the request, or the token profile part. */
export type TransactionPaymentData =
  | {
      readonly profile: {
        readonly customerProfileId: string;
        readonly paymentProfile: { readonly paymentProfileId: string };
      };
    }
  | { readonly payment: { readonly opaqueData: unknown } };

/**
 * `payment_utils.split_partner_name` (addons/payment/utils.py:231-242): split on
 * whitespace, the last word is the last name. Odoo indexes parts[0] and raises
 * on an empty name; the port returns two empty strings.
 */
export function splitPartnerName(partnerName: string): readonly [string, string] {
  const parts = partnerName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return ['', ''];
  }
  if (parts.length === 1) {
    return [parts[0], ''];
  }
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

/**
 * `_prepare_tx_data` (:245-263): exactly one of a token or opaque data. Odoo
 * asserts; the port raises a typed error.
 */
export function buildTransactionData(input: {
  readonly token?: AuthorizeTokenLike | null;
  readonly opaqueData?: JsonObject | null;
}): TransactionPaymentData {
  const hasToken = input.token != null;
  const hasOpaqueData = input.opaqueData != null;
  if (hasToken === hasOpaqueData) {
    throw new PaymentAuthorizeError(
      'invalid-payment-data',
      'Exactly one of token or opaque_data must be specified',
    );
  }
  if (input.token) {
    return {
      profile: {
        customerProfileId: input.token.authorizeProfile,
        paymentProfile: { paymentProfileId: input.token.providerRef },
      },
    };
  }
  return { payment: { opaqueData: input.opaqueData } };
}

/** The billTo block (:166-202): companies keep the whole name as last name. */
function buildBillTo(transaction: AuthorizeTransactionLike): JsonObject {
  const splitName = transaction.partnerIsCompany
    ? ['', transaction.partnerName]
    : splitPartnerName(transaction.partnerName);
  return {
    firstName: splitName[0].slice(0, 50),
    lastName: splitName[1].slice(0, 50), // lastName is always required
    company: transaction.partnerIsCompany ? transaction.partnerName.slice(0, 50) : '',
    address: (transaction.partnerAddress ?? '').slice(0, 60),
    city: (transaction.partnerCity ?? '').slice(0, 40),
    state: (transaction.partnerStateName ?? '').slice(0, 40),
    zip: (transaction.partnerZip ?? '').slice(0, 20),
    country: (transaction.partnerCountryName ?? '').slice(0, 60),
  };
}

/**
 * `_prepare_authorization_transaction_request` (:166-202): the transactionRequest
 * dict. The key order is the XSD order: transactionType, amount, the payment
 * data, order, customer, billTo, customerIP. The billTo block is only sent
 * without a token profile.
 */
export function buildTransactionRequestData(
  transactionType: string,
  paymentData: TransactionPaymentData,
  transaction: AuthorizeTransactionLike,
): JsonObject {
  const billTo = 'profile' in paymentData ? null : buildBillTo(transaction);
  return {
    transactionRequest: {
      transactionType,
      amount: formatAmount(transaction.amount),
      ...paymentData,
      order: {
        invoiceNumber: transaction.reference.slice(0, 20),
        description: transaction.reference.slice(0, 255),
      },
      customer: { email: transaction.partnerEmail || '' },
      ...(billTo ? { billTo } : {}),
      customerIP: transaction.customerIpAddress,
    },
  };
}

/** One prepared API call and how its response must be read. */
export interface AuthorizeApiPlan {
  readonly call: ApiCall;
  /** The `x_type` Odoo records for the response. */
  readonly responseOperation: string;
  /** `auth_and_capture` appends the transaction errors to the reason text. */
  readonly appendTransactionErrors: boolean;
}

export type AuthorizeTransactionOperation = 'authorize' | 'authAndCapture';

/**
 * `authorize` (:203-219) and `auth_and_capture` (:220-244): authorize-only uses
 * `authOnlyTransaction`; the capture variant uses `authCaptureTransaction` and
 * also reports the transaction errors.
 */
export function planAuthorizeTransaction(input: {
  readonly operation: AuthorizeTransactionOperation;
  readonly transaction: AuthorizeTransactionLike;
  readonly token?: AuthorizeTokenLike | null;
  readonly opaqueData?: JsonObject | null;
}): AuthorizeApiPlan {
  const paymentData = buildTransactionData(input);
  const authorizeOnly = input.operation === 'authorize';
  const transactionType = authorizeOnly ? 'authOnlyTransaction' : 'authCaptureTransaction';
  return {
    call: apiCall(
      'createTransactionRequest',
      buildTransactionRequestData(transactionType, paymentData, input.transaction),
    ),
    responseOperation: authorizeOnly ? 'auth_only' : 'auth_capture',
    appendTransactionErrors: !authorizeOnly,
  };
}

/**
 * `_send_payment_request` / `_authorize_create_transaction_request` decision
 * (payment_transaction.py): manual capture or a validation transaction is
 * authorize-only, everything else authorizes and captures.
 */
export function authorizeTransactionOperation(
  captureManually: boolean,
  operation: string,
): AuthorizeTransactionOperation {
  return captureManually || operation === 'validation' ? 'authorize' : 'authAndCapture';
}

/**
 * Format an `AuthorizeApiPlan` response. `auth_and_capture` overwrites the
 * reason text with the joined transaction error texts (:220-244).
 */
export function applyAuthorizeResponse(
  plan: AuthorizeApiPlan,
  response: JsonObject | null | undefined,
): FormattedApiResponse {
  const formatted = formatApiResponse(response, plan.responseOperation);
  if (plan.appendTransactionErrors) {
    const errors = asArray(asObject(response?.transactionResponse)?.errors);
    if (errors.length > 0) {
      formatted.x_response_reason_text = errors
        .map((error) => String(asObject(error)?.errorText ?? ''))
        .join('\n');
    }
  }
  return formatted;
}

/** `capture` (:278-302): a prior-auth capture for the rounded amount. */
export function planCapture(transactionId: string, amount: number): AuthorizeApiPlan {
  return {
    call: apiCall('createTransactionRequest', {
      transactionRequest: {
        transactionType: 'priorAuthCaptureTransaction',
        amount: formatAmount(amount),
        refTransId: transactionId,
      },
    }),
    responseOperation: 'prior_auth_capture',
    appendTransactionErrors: false,
  };
}

/** `void` (:303-321): a void of the referenced transaction. */
export function planVoid(transactionId: string): AuthorizeApiPlan {
  return {
    call: apiCall('createTransactionRequest', {
      transactionRequest: {
        transactionType: 'voidTransaction',
        refTransId: transactionId,
      },
    }),
    responseOperation: 'void',
    appendTransactionErrors: false,
  };
}

/**
 * `refund` (:322-362): the payment data is rebuilt from the transaction details;
 * a bank account keeps its routing/account/name, a card keeps the number and a
 * placeholder expiration date.
 */
export function refundPaymentData(txDetails: JsonObject): JsonObject {
  const transactionPayment = asObject(asObject(txDetails.transaction)?.payment) ?? {};
  if ('bankAccount' in transactionPayment) {
    const bankAccount = asObject(transactionPayment.bankAccount) ?? {};
    return {
      bankAccount: {
        routingNumber: bankAccount.routingNumber ?? null,
        accountNumber: bankAccount.accountNumber ?? null,
        nameOnAccount: bankAccount.nameOnAccount ?? null,
      },
    };
  }
  const creditCard = asObject(transactionPayment.creditCard) ?? {};
  return {
    creditCard: {
      cardNumber: creditCard.cardNumber ?? null,
      expirationDate: 'XXXX',
    },
  };
}

/** `refund` (:322-362): a refund transaction for the rounded amount. */
export function planRefund(
  transactionId: string,
  amount: number,
  txDetails: JsonObject,
): AuthorizeApiPlan {
  return {
    call: apiCall('createTransactionRequest', {
      transactionRequest: {
        transactionType: 'refundTransaction',
        amount: formatAmount(amount),
        payment: refundPaymentData(txDetails),
        refTransId: transactionId,
      },
    }),
    responseOperation: 'refund',
    appendTransactionErrors: false,
  };
}
