/**
 * Pure myDATA document bookkeeping from Odoo 20
 * `l10n_gr_edi/models/l10n_gr_edi_document.py`.
 */

/** A `l10n_gr_edi.document` state. */
export type MydataDocumentState =
  | 'invoice_sent'
  | 'invoice_error'
  | 'bill_fetched'
  | 'bill_sent'
  | 'bill_error';

/**
 * State of a document created after a send attempt.
 *
 * Odoo 20 `l10n_gr_edi/models/l10n_gr_edi_document.py:99-104`
 * (`_l10n_gr_edi_get_document_state`): sale documents get the invoice states,
 * purchase documents the bill states.
 */
export function documentState(isSale: boolean, outcome: 'sent' | 'error'): MydataDocumentState {
  if (outcome === 'error') {
    return isSale ? 'invoice_error' : 'bill_error';
  }
  return isSale ? 'invoice_sent' : 'bill_sent';
}

/**
 * XML template rendered for a record.
 *
 * Odoo 20 `l10n_gr_edi/models/l10n_gr_edi_document.py:110-112`
 * (`_l10n_gr_edi_get_xml_template`): purchase documents render the expense
 * classification, everything else the invoice.
 */
export function xmlTemplateForRecord(
  isPurchase: boolean,
): 'l10n_gr_edi.mydata_expense_classification' | 'l10n_gr_edi.mydata_invoice' {
  return isPurchase ? 'l10n_gr_edi.mydata_expense_classification' : 'l10n_gr_edi.mydata_invoice';
}

/** Error states, from `_l10n_gr_edi_get_error_states` (l10n_gr_edi_document.py:114-115). */
export const MYDATA_ERROR_STATES: ReadonlySet<MydataDocumentState> = new Set([
  'invoice_error',
  'bill_error',
]);

/**
 * XML attachment name of a record.
 *
 * Odoo 20 `l10n_gr_edi/models/l10n_gr_edi_document.py:118-168`
 * (`_l10n_gr_edi_create_error_document` and `_create_sent_document`):
 * `mydata_<name with / replaced by _>.xml`.
 */
export function attachmentName(recordName: string): string {
  return `mydata_${recordName.replaceAll('/', '_')}.xml`;
}

/** Values Odoo passes to `create` for an error document (l10n_gr_edi_document.py:118-138). */
export function errorDocumentValues(input: { moveId: number; isSale: boolean; error: string }): {
  move_id: number;
  state: MydataDocumentState;
  message: string;
} {
  return {
    move_id: input.moveId,
    state: documentState(input.isSale, 'error'),
    message: input.error,
  };
}

/** Values Odoo passes to `create` for a sent document (l10n_gr_edi_document.py:140-167). */
export function sentDocumentValues(input: {
  moveId: number;
  isSale: boolean;
  mark: string;
  clsMark?: string | null;
  url: string;
}): {
  move_id: number;
  state: MydataDocumentState;
  mydata_mark: string;
  mydata_cls_mark: string | null;
  mydata_url: string;
} {
  return {
    move_id: input.moveId,
    state: documentState(input.isSale, 'sent'),
    mydata_mark: input.mark,
    mydata_cls_mark: input.clsMark ?? null,
    mydata_url: input.url,
  };
}

/** One successful myDATA response entry. */
export interface MydataResultSuccess {
  mydata_mark: string;
  mydata_url: string;
  mydata_cls_mark?: string;
}

/** The `_make_mydata_request` result: a global error or indexed per-invoice entries. */
export type MydataSendResult =
  | { error: string }
  | Record<number, MydataResultSuccess | { error: string }>;

/** What to do with one sent move. */
export type SendResultAction =
  | { index: number; kind: 'error'; error: string; hasXml: boolean }
  | {
      index: number;
      kind: 'sent';
      mark: string;
      clsMark?: string;
      url: string;
      hasXml: boolean;
    };

/**
 * Plan the document updates for a myDATA send result.
 *
 * Odoo 20 `l10n_gr_edi/models/l10n_gr_edi_document.py:169-207`
 * (`_l10n_gr_edi_handle_send_result`): a top-level `error` marks every sent
 * move as an error without XML; otherwise each indexed response maps to its
 * move, previous error documents are unlinked, and the response becomes an
 * error or sent document with the per-move XML. `hasXml` records whether Odoo
 * attaches the generated XML (false only for the top-level error). The unlink
 * and attachment creation are ORM side effects left to the caller.
 *
 * Limitation: JavaScript iterates integer-like object keys in ascending order,
 * while Odoo keeps the response order; an out-of-order response would map
 * differently.
 */
export function planSendResult(result: MydataSendResult, moveCount: number): SendResultAction[] {
  if ('error' in result && typeof result.error === 'string') {
    return Array.from({ length: moveCount }, (_, index) => ({
      index,
      kind: 'error' as const,
      error: result.error,
      hasXml: false,
    }));
  }
  const actions: SendResultAction[] = [];
  for (const [key, entry] of Object.entries(result)) {
    const index = Number(key);
    if ('error' in entry) {
      actions.push({ index, kind: 'error', error: entry.error, hasXml: true });
    } else {
      actions.push({
        index,
        kind: 'sent',
        mark: entry.mydata_mark,
        clsMark: entry.mydata_cls_mark,
        url: entry.mydata_url,
        hasXml: true,
      });
    }
  }
  return actions;
}
