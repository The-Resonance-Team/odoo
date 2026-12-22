// Pure ZATCA invoice-type, transaction-type and payment-means decisions.
// Source: odoo-old/addons/l10n_sa_edi/models/account_move.py
//   TRANSACTION_TYPES                          :7
//   _compute_l10n_sa_edi_transaction_type_ids   :24-30
//   _get_l10n_sa_edi_invoice_type_code          :281-300
//   billing reference choice in _add_invoice_header_nodes
//                                              account_edi_xml_ubl_21_zatca.py:78-95
// and odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py
//   PAYMENT_MEANS_CODE                          :21-27
//   _add_invoice_payment_means_nodes             :372-389
//   _l10n_sa_get_adjustment_reason               zatca_mixin.py:35-38

/** Transaction types, in the order they fill the ZATCA invoice type code. */
export const TRANSACTION_TYPES = ['party', 'nominal', 'export', 'summary', 'self_bill'] as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/**
 * _compute_l10n_sa_edi_transaction_type_ids (account_move.py:24-30): a tax
 * invoice to a non-Saudi partner defaults to the export transaction type,
 * anything else has none.
 */
export function defaultTransactionTypes(
  partnerCountryCode: string | null | undefined,
  invoiceType: 'tax' | 'simplified' | null | undefined,
): TransactionType[] {
  if (partnerCountryCode !== 'SA' && invoiceType === 'tax') {
    return ['export'];
  }
  return [];
}

/**
 * _get_l10n_sa_edi_invoice_type_code (account_move.py:281-300): the 7-character
 * NNPNESB code, 01 for a tax invoice and 02 for a simplified one, then one bit
 * per transaction type in TRANSACTION_TYPES order. Third-party and self-billed
 * are not implemented by Odoo; the bits are simply 0 when the type is absent.
 */
export function invoiceTypeCode(
  invoiceType: 'tax' | 'simplified' | null | undefined,
  activeTransactionTypes: readonly string[],
): string {
  let code = invoiceType === 'tax' ? '01' : '02';
  for (const transactionType of TRANSACTION_TYPES) {
    code += activeTransactionTypes.includes(transactionType) ? '1' : '0';
  }
  return code;
}

export type UblInvoiceTypeCode = 383 | 381 | 386 | 388;

/**
 * InvoiceTypeCode choice (account_edi_xml_ubl_21_zatca.py:63-72): a debit note
 * (debit origin) is 383, a refund 381, a downpayment 386 and everything else
 * 388.
 */
export function ublInvoiceTypeCode(input: {
  readonly hasDebitOrigin: boolean;
  readonly moveType: string;
  readonly isDownpayment: boolean;
}): UblInvoiceTypeCode {
  if (input.hasDebitOrigin) {
    return 383;
  }
  if (input.moveType === 'out_refund') {
    return 381;
  }
  if (input.isDownpayment) {
    return 386;
  }
  return 388;
}

export interface BillingReference {
  /** `cbc:ID` text of `cac:BillingReference/cac:InvoiceDocumentReference`. */
  readonly id: string | null;
}

/**
 * BillingReference (account_edi_xml_ubl_21_zatca.py:78-95): only a refund or
 * a debit note has one; a refund references the reversed entry name or the
 * customer reference, a debit note the original invoice name.
 */
export function billingReference(input: {
  readonly moveType: string;
  readonly hasDebitOrigin: boolean;
  readonly reversedEntryName?: string | null;
  readonly ref?: string | null;
  readonly debitOriginName?: string | null;
}): BillingReference | null {
  if (input.moveType === 'out_refund') {
    return { id: input.reversedEntryName || input.ref || null };
  }
  if (input.hasDebitOrigin) {
    return { id: input.debitOriginName || null };
  }
  return null;
}

/**
 * _l10n_sa_check_billing_reference (account_move.py:161-167): a credit or
 * debit note has a reversed move, a debited move or a customer reference.
 */
export function hasBillingReference(input: {
  readonly hasDebitOrigin: boolean;
  readonly hasReversedEntry: boolean;
  readonly ref?: string | null;
}): boolean {
  return input.hasDebitOrigin || input.hasReversedEntry || Boolean(input.ref);
}

/** _add_invoice_config_vals (zatca_ubl_mixin.py:46-52): the root is always Invoice. */
export const ZATCA_DOCUMENT_TYPE = 'invoice';

/**
 * _l10n_sa_get_adjustment_reason (zatca_mixin.py:35-38): the readable ZATCA
 * reason when the move shows one, the customer reference otherwise.
 */
export function adjustmentReason(input: {
  readonly showReason: boolean;
  readonly reasonLabel?: string | null;
  readonly ref?: string | null;
}): string | null {
  return input.showReason ? (input.reasonLabel ?? null) : (input.ref ?? null);
}

/** PAYMENT_MEANS_CODE (zatca_ubl_mixin.py:21-27): key to UN/ECE 4461 code. */
export const PAYMENT_MEANS_CODE: Readonly<Record<string, number>> = {
  bank: 42,
  card: 48,
  cash: 10,
  transfer: 30,
  unknown: 1,
};

/**
 * _add_invoice_payment_means_nodes (zatca_ubl_mixin.py:378-386): an unknown
 * key falls back to 1 ("Instrument not defined").
 */
export function paymentMeansCode(key: string): number {
  return PAYMENT_MEANS_CODE[key] ?? PAYMENT_MEANS_CODE.unknown;
}

export interface PaymentMeansNode {
  readonly code: number;
  readonly listId: 'UN/ECE 4461';
  readonly instructionNote: string | null;
}

/** The ZATCA overrides of `cac:PaymentMeans` (zatca_ubl_mixin.py:372-389). */
export function paymentMeansNode(input: {
  readonly key: string;
  readonly instructionNote: string | null;
}): PaymentMeansNode {
  return {
    code: paymentMeansCode(input.key),
    listId: 'UN/ECE 4461',
    instructionNote: input.instructionNote,
  };
}
