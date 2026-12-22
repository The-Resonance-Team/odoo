/**
 * Pure send decisions from Odoo 20
 * `l10n_gr_edi/models/account_move_send.py`,
 * `account_move.py` and `wizard/account_move_reversal.py`.
 */
import type { MydataDocumentState } from './documents';

/**
 * Whether the myDATA extra EDI applies to a move.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_send.py:8-10`
 * (`_is_gr_edi_applicable`): the send flag computed on the move.
 */
export function isGrEdiApplicable(enableSendInvoices: boolean): boolean {
  return enableSendInvoices;
}

/**
 * Peppol sending is postponed until myDATA returned a mark.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_send.py:12-22`
 * (`_is_applicable_to_move`): the base answer must be true, the method must
 * be `peppol` and the move Greek; then, when the effective format (the
 * move data's or the commercial partner's Peppol format) is `ubl_gr`, a
 * missing mark blocks the send.
 */
export function isApplicableToMove(input: {
  baseResult: boolean;
  method: string;
  countryCode: string | null | undefined;
  mark?: string | null;
  invoiceEdiFormat?: string | null;
  partnerPeppolEdiFormat?: string | null;
}): boolean {
  if (!input.baseResult || input.method !== 'peppol' || input.countryCode !== 'GR') {
    return input.baseResult;
  }
  const format = input.invoiceEdiFormat || input.partnerPeppolEdiFormat;
  if (format === 'ubl_gr' && !input.mark) {
    return false;
  }
  return input.baseResult;
}

/** The myDATA extra EDI entry, as Odoo adds it (account_move_send.py:24-28). */
export const GR_EDI_EXTRA_EDI = { label: 'myDATA' } as const;

/**
 * Add the `gr_edi` extra EDI to a dictionary of extras.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_send.py:24-28`
 * (`_get_all_extra_edis`): the entry is `{'label': 'myDATA', 'is_applicable':
 * <move flag>}`. Returns a new object; the base entries are kept.
 */
export function extraEdis(
  base: Readonly<Record<string, unknown>>,
  enableSendInvoices: boolean,
): Record<string, unknown> {
  return {
    ...base,
    gr_edi: { label: GR_EDI_EXTRA_EDI.label, is_applicable: isGrEdiApplicable(enableSendInvoices) },
  };
}

/**
 * Alert key when a Greek Peppol invoice has not been sent to myDATA yet.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_send.py:42-52`
 * (`_get_alerts`): one warning when any move is Greek, sends via Peppol in
 * `ubl_gr` and has no mark. The message is fixed in Odoo.
 */
export const PEPPOL_REQUIRES_MYDATA_MESSAGE =
  'Invoice(s) are not yet sent to myDATA. First enable myDATA sending, then you can send via Peppol for B2G invoicing.';

/** Whether the Peppol-without-myDATA alert applies to at least one move. */
export function peppolRequiresMydata(
  moves: readonly {
    countryCode: string | null | undefined;
    sendingMethods: readonly string[];
    invoiceEdiFormat: string | null | undefined;
    mark?: string | null;
  }[],
): boolean {
  return moves.some(
    (move) =>
      move.countryCode === 'GR' &&
      move.sendingMethods.includes('peppol') &&
      move.invoiceEdiFormat === 'ubl_gr' &&
      !move.mark,
  );
}

/**
 * Per-invoice error when the myDATA send did not reach the sent state.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_send.py:66-85`
 * (`_call_web_service_before_invoice_pdf_render`): only invoices that asked
 * for the `gr_edi` extra EDI are checked; a state other than
 * `invoice_sent` yields Odoo's error block with the first sorted document's
 * message. Returns null otherwise.
 */
export function invoiceSendError(input: {
  hasGrEdi: boolean;
  mydataState: MydataDocumentState | null | undefined;
  firstDocumentMessage?: string | null;
}): { error_title: string; errors: string[] } | null {
  if (!input.hasGrEdi || input.mydataState === 'invoice_sent') {
    return null;
  }
  return {
    error_title: 'Error when sending invoice to myDATA',
    errors: [input.firstDocumentMessage ?? ''],
  };
}

/**
 * Invoice report to print: the myDATA one once the invoice was sent.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:238-243`
 * (`_get_name_invoice_report`): `l10n_gr_edi.report_invoice_document` when
 * the myDATA state is `invoice_sent`, else the base report.
 */
export function invoiceReportName(
  mydataState: string | null | undefined,
  baseReport: string,
): string {
  return mydataState === 'invoice_sent' ? 'l10n_gr_edi.report_invoice_document' : baseReport;
}

/**
 * myDATA barcode URL parameters of a sent document.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:245-268`
 * (`_l10n_gr_edi_get_extra_invoice_report_values`): for a sent document the
 * URL is `/report/barcode/?` plus `urlencode` of QR type, quiet 0, the
 * myDATA URL, and a 180x180 size; other states add nothing (empty object).
 */
export function barcodeReportValues(input: {
  state: MydataDocumentState;
  mydataUrl?: string | null;
  mark?: string | null;
  clsMark?: string | null;
}): Record<string, string> {
  if (input.state !== 'invoice_sent' && input.state !== 'bill_sent') {
    return {};
  }
  const params = new URLSearchParams({
    barcode_type: 'QR',
    quiet: '0',
    value: input.mydataUrl ?? '',
    width: '180',
    height: '180',
  });
  return {
    barcode_src: `/report/barcode/?${params.toString()}`,
    mydata_mark: input.mark ?? '',
    mydata_cls_mark: input.clsMark ?? '',
  };
}

/**
 * Guard the batch send of vendor bills.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:680-691`
 * (`_l10n_gr_edi_try_send_batch`): raises for any sale document, then for any
 * move that cannot send its classification. Returns the first error message
 * (Odoo raises `UserError`) or null.
 */
export function batchSendGuard(
  moves: readonly { isSale: boolean; enableSendExpenseClassification: boolean }[],
): string | null {
  if (moves.some((move) => move.isSale)) {
    return 'You should use Send & Print wizard for sending customer invoices to myDATA.';
  }
  if (moves.some((move) => !move.enableSendExpenseClassification)) {
    return 'Some of the selected moves does not meet the requirements to be sent to myDATA.';
  }
  return null;
}

/** One `l10n_gr_edi.document` as read by the move summary. */
export interface DocumentSummaryRow {
  state: MydataDocumentState;
  mydataMark?: string | null;
  mydataClsMark?: string | null;
  attachmentId?: number | null;
}

/**
 * myDATA state, marks and attachment of a move.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:114-129`
 * (`_compute_from_l10n_gr_edi_document_ids`): documents are read in the
 * model order (`datetime DESC, id DESC`, l10n_gr_edi_document.py:76) and the
 * first one in a sent or fetched state provides all values; no such document
 * clears them. Pass documents already in that order.
 */
export function documentSummary(documents: readonly DocumentSummaryRow[]): {
  state: MydataDocumentState | null;
  mark: string | null;
  clsMark: string | null;
  attachmentId: number | null;
} {
  for (const document of documents) {
    if (
      document.state === 'invoice_sent' ||
      document.state === 'bill_fetched' ||
      document.state === 'bill_sent'
    ) {
      return {
        state: document.state,
        mark: document.mydataMark ?? null,
        clsMark: document.mydataClsMark ?? null,
        attachmentId: document.attachmentId ?? null,
      };
    }
  }
  return { state: null, mark: null, clsMark: null, attachmentId: null };
}

/**
 * Reversal values for a Greek invoice.
 *
 * Odoo 20 `l10n_gr_edi/wizard/account_move_reversal.py:8-12`
 * (`_prepare_default_reversal`): on a Greek company the credit note is
 * correlated with the reversed move, but only when the move has a myDATA
 * mark. Returns the base values with `l10n_gr_edi_correlation_id` set to the
 * move id, or unchanged.
 */
export function prepareDefaultReversal<T extends Record<string, unknown>>(
  base: T,
  input: { countryCode: string | null | undefined; moveId: number; mark?: string | null },
): T & { l10n_gr_edi_correlation_id?: number } {
  if (input.countryCode === 'GR' && input.mark) {
    return { ...base, l10n_gr_edi_correlation_id: input.moveId };
  }
  return base;
}
