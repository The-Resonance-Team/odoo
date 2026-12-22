/**
 * Pure `account.move` myDATA decisions from Odoo 20
 * `l10n_gr_edi/models/account_move.py`.
 */
import {
  INVOICE_TYPES_HAVE_EXPENSE,
  INVOICE_TYPES_HAVE_INCOME,
  TYPES_WITH_CORRELATE_INVOICE,
  TYPES_WITH_MANDATORY_PAYMENT,
} from './classification-data';

/**
 * Comma-separated invoice types offered for a document.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:183-191`
 * (`_compute_l10n_gr_edi_available_inv_type`): sale documents get the income
 * types, purchase documents the expense types, entries none.
 */
export function availableInvoiceType(isSale: boolean, isPurchase: boolean): string {
  if (isSale) {
    return INVOICE_TYPES_HAVE_INCOME.join(',');
  }
  if (isPurchase) {
    return INVOICE_TYPES_HAVE_EXPENSE.join(',');
  }
  return '';
}

export interface InvoiceTypeInput {
  countryCode: string | null | undefined;
  /** Odoo `move_type`: `out_invoice`, `in_invoice`, `out_refund`, `entry`, ... */
  moveType: string;
  /** Odoo `move.is_refund()`: `out_refund` or `in_refund`. */
  isRefund: boolean;
  /** Current value of `l10n_gr_edi_inv_type`, if any. */
  currentInvType?: string | null;
  /** Whether `l10n_gr_edi_correlation_id` is set. */
  hasCorrelation?: boolean;
  /** Comma-separated available types, as from {@link availableInvoiceType}. */
  availableInvType?: string;
  /** Invoice types of the fiscal position's preferred classifications, in order. */
  fiscalPositionPreferredInvTypes?: readonly string[];
}

/**
 * Default myDATA invoice type for a move.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:193-216`
 * (`_compute_l10n_gr_edi_inv_type`): only Greek companies get a type; an
 * existing value (or any entry) is kept; refunds are `5.1` with a correlated
 * invoice and `5.2` without; other documents default to `1.1` for
 * `out_invoice` and `13.1` otherwise, overridden by the first fiscal-position
 * preference whose type is available. Non-Greek companies yield null
 * (Odoo `False`).
 */
export function invoiceType(input: InvoiceTypeInput): string | null {
  if (input.countryCode !== 'GR') {
    return null;
  }
  if (input.currentInvType || input.moveType === 'entry') {
    return input.currentInvType ?? null;
  }
  if (input.isRefund) {
    return input.hasCorrelation ? '5.1' : '5.2';
  }
  let type = input.moveType === 'out_invoice' ? '1.1' : '13.1';
  const available = (input.availableInvType ?? '').split(',');
  const preferred = (input.fiscalPositionPreferredInvTypes ?? []).find((candidate) =>
    available.includes(candidate),
  );
  if (preferred) {
    type = preferred;
  }
  return type;
}

/**
 * Which myDATA fields are mandatory for a document.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:218-226`
 * (`_compute_l10n_gr_edi_need_fields`): a correlated invoice is required for
 * the correlate types on sale documents; the payment method is mandatory for
 * every type except the forbidden-payment ones.
 */
export function needInvoiceFields(
  invType: string | null | undefined,
  isSale: boolean,
): { needCorrelated: boolean; needPaymentMethod: boolean } {
  const type = invType ?? '';
  return {
    needCorrelated: (TYPES_WITH_CORRELATE_INVOICE as readonly string[]).includes(type) && isSale,
    needPaymentMethod: (TYPES_WITH_MANDATORY_PAYMENT as readonly string[]).includes(type),
  };
}

/**
 * Default payment method of a move.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:171-179`
 * (`_compute_l10n_gr_edi_payment_method`): Greek moves default to `1` and keep
 * an existing value; other countries clear it (null for Odoo `False`).
 */
export function defaultPaymentMethod(
  countryCode: string | null | undefined,
  current: string | null | undefined,
): string | null {
  if (countryCode === 'GR') {
    return current || '1';
  }
  return null;
}

/**
 * Whether a move can be sent to myDATA.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:230-236`
 * (`_l10n_gr_edi_eligible_for_mydata`): a Greek company and a posted move.
 */
export function eligibleForMydata(
  countryCode: string | null | undefined,
  state: string | null | undefined,
): boolean {
  return countryCode === 'GR' && state === 'posted';
}

/**
 * The myDATA action flags of a move.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:150-169`
 * (`_compute_l10n_gr_edi_enable_fields`): viewing needs a Greek invoice;
 * sending needs eligibility and no final myDATA state (null or
 * `bill_fetched`); invoices send the invoice, bills send the expense
 * classification once a mark exists.
 */
export function mydataEnableFlags(input: {
  countryCode: string | null | undefined;
  state: string | null | undefined;
  mydataState: string | null | undefined;
  isInvoice: boolean;
  isSale: boolean;
  isPurchase: boolean;
  mark: string | null | undefined;
}): {
  enableViewMydata: boolean;
  enableSendInvoices: boolean;
  enableSendExpenseClassification: boolean;
} {
  const eligible = eligibleForMydata(input.countryCode, input.state);
  const commonSendRequirements =
    eligible &&
    (input.mydataState === null ||
      input.mydataState === undefined ||
      input.mydataState === 'bill_fetched');
  return {
    enableViewMydata: input.countryCode === 'GR' && input.isInvoice,
    enableSendInvoices: commonSendRequirements && input.isSale,
    enableSendExpenseClassification: commonSendRequirements && input.isPurchase && !!input.mark,
  };
}

/**
 * Whether the myDATA state forbids resetting the move to draft.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:131-138`
 * (`_compute_show_reset_to_draft_button`): sent invoices and bills block it.
 */
export function blocksResetToDraft(mydataState: string | null | undefined): boolean {
  return mydataState === 'invoice_sent' || mydataState === 'bill_sent';
}

/**
 * Whether a UBL/CII XML file is needed, postponing Greek B2G until the mark
 * exists.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:693-703`
 * (`_need_ubl_cii_xml`): the base answer must be true, and `ubl_gr` also
 * needs `l10n_gr_edi_mark`.
 */
export function needUblCiiXml(
  ublCiiFormat: string,
  mark: string | null | undefined,
  baseNeeds: boolean,
): boolean {
  if (!baseNeeds) {
    return false;
  }
  if (ublCiiFormat === 'ubl_gr') {
    return !!mark;
  }
  return true;
}
