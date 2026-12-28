// Pure ports of Odoo 20 `payment_custom` transaction decisions.
// Source: addons/payment_custom/models/payment_transaction.py

import {
  CUSTOM_PROCESS_URL,
  CUSTOM_PROVIDER_CODE,
  CUSTOM_STATE_DONE_KEY,
} from './const';

export type CustomTransactionState = 'done' | 'pending';

/**
 * _get_specific_rendering_values: custom providers post to the custom
 * processing controller with the transaction reference.
 */
export function getSpecificRenderingValues(reference: string): {
  api_url: string;
  url_params: { reference: string };
} {
  return {
    api_url: CUSTOM_PROCESS_URL,
    url_params: { reference },
  };
}

/**
 * _apply_updates: pay_on_invoice is confirmed immediately; wire transfer
 * (and other custom modes) is confirmed only when the payload carries the
 * confirmed key. Otherwise the transaction stays pending.
 */
export function applyCustomUpdates(
  paymentMethodCode: string | null | undefined,
  paymentData: Readonly<Record<string, unknown>>,
): CustomTransactionState {
  if (paymentMethodCode === 'pay_on_invoice' || Boolean(paymentData[CUSTOM_STATE_DONE_KEY])) {
    return 'done';
  }
  return 'pending';
}

/**
 * _extract_amount_data: custom flows skip amount validation (return None).
 * Returns null for custom providers, or 'delegate' for others.
 */
export function extractAmountData(providerCode: string): null | 'delegate' {
  if (providerCode !== CUSTOM_PROVIDER_CODE) {
    return 'delegate';
  }
  return null;
}

/**
 * _log_received_message: remove custom-provider transactions before logging.
 */
export function filterTransactionsForReceivedMessage<
  T extends { readonly providerCode: string },
>(transactions: readonly T[]): T[] {
  return transactions.filter((t) => t.providerCode !== CUSTOM_PROVIDER_CODE);
}

/**
 * _get_sent_message: custom providers use a specific message.
 * Returns the message for custom providers, or null to delegate to super.
 */
export function getSentMessage(
  providerCode: string,
  providerName: string,
): string | null {
  if (providerCode === CUSTOM_PROVIDER_CODE) {
    return `The customer has selected ${providerName} to make the payment.`;
  }
  return null;
}

/**
 * Minimal HTML-empty check for the status-message decision.
 * Odoo uses `odoo.tools.is_html_empty` (lxml-based). This covers the cases
 * relevant to payment_custom: null/empty strings and markup with no text.
 */
export function isHtmlEmpty(value: string | null | undefined): boolean {
  if (value == null) return true;
  const stripped = value
    .replace(/&nbsp;|\u00a0/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .trim();
  return stripped.length === 0;
}

/**
 * _get_status_message: for a pending custom transaction with no status
 * message, show "Finalize your payment".
 * Returns the override message, or null to keep the super result.
 */
export function getStatusMessage(input: {
  readonly providerCode: string;
  readonly state: string;
  readonly statusMessage: string | null | undefined;
}): string | null {
  if (
    input.providerCode === CUSTOM_PROVIDER_CODE &&
    input.state === 'pending' &&
    isHtmlEmpty(input.statusMessage)
  ) {
    return '<h4>Finalize your payment</h4>';
  }
  return null;
}

/**
 * _requires_payment_instructions: wire transfer always requires instructions;
 * other modes delegate to super.
 */
export function requiresPaymentInstructions(
  customMode: string | null | undefined,
): boolean | 'delegate' {
  if (customMode !== 'wire_transfer') {
    return 'delegate';
  }
  return true;
}

export interface CommunicationInput {
  /** First linked invoice's payment reference, if any. */
  readonly invoicePaymentReference?: string | null;
  /** First linked sale order's reference, if any. */
  readonly saleOrderReference?: string | null;
  /** The transaction reference (fallback). */
  readonly transactionReference: string;
}

/**
 * _get_communication: prefer invoice payment reference, then sale order
 * reference, then the transaction reference.
 */
export function getCommunication(input: CommunicationInput): string {
  const invoiceRef = input.invoicePaymentReference ?? '';
  if (invoiceRef) {
    return invoiceRef;
  }
  const saleRef = input.saleOrderReference ?? '';
  if (saleRef) {
    return saleRef;
  }
  return input.transactionReference;
}

export interface QrCodeEligibilityInput {
  readonly qrCodeEnabled: boolean;
  readonly hasBankAccount: boolean;
}

/**
 * _get_custom_qr_code: a QR code is only built when the provider has QR
 * enabled and a bank account is available. The actual QR generation
 * (res.partner.bank.build_qr_code_base64) is ORM/account-localization
 * behavior and is out of scope; the caller builds the QR when eligible.
 */
export function canBuildCustomQrCode(input: QrCodeEligibilityInput): boolean {
  return input.qrCodeEnabled && input.hasBankAccount;
}

/**
 * Payload shape the custom controller records for a processing request.
 * controllers/main.py: only the reference is kept.
 */
export function buildProcessingPayload(reference: string | null | undefined): {
  reference: string | null;
} {
  return { reference: reference ?? null };
}
