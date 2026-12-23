/**
 * myDATA document decisions for delivery notes, from Odoo 20
 * `l10n_gr_edi_delivery_note/models/l10n_gr_edi_document.py` and
 * `models/stock_picking.py:86-100`.
 */
import {
  documentState,
  MYDATA_ERROR_STATES,
  xmlTemplateForRecord,
  type MydataDocumentState,
} from '@odoo/addon-l10n-gr-edi';

/** The states the delivery-note extension adds (l10n_gr_edi_document.py:8-17). */
export type DeliveryNoteDocumentState = 'delivery_note_sent' | 'delivery_note_error';

/** Every `l10n_gr_edi.document` state once the extension is loaded. */
export type GreeceDocumentState = MydataDocumentState | DeliveryNoteDocumentState;

/**
 * Error states of a document.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/l10n_gr_edi_document.py:37-39`
 * (`_l10n_gr_edi_get_error_states`): the parent error states plus
 * `delivery_note_error` (a Python set union, so order is not meaningful).
 */
export const DELIVERY_NOTE_ERROR_STATES: ReadonlySet<GreeceDocumentState> = new Set([
  ...MYDATA_ERROR_STATES,
  'delivery_note_error',
]);

/**
 * State of a document created after a send attempt.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/l10n_gr_edi_document.py:19-23`
 * (`_l10n_gr_edi_get_document_state`): a `stock.picking` record gets
 * `delivery_note_error` on error and `delivery_note_sent` otherwise; any
 * other record falls back to the parent (invoice/bill states).
 */
export function documentStateForRecord(input: {
  isStockPicking: boolean;
  isSale: boolean;
  outcome: 'sent' | 'error';
}): GreeceDocumentState {
  if (input.isStockPicking) {
    return input.outcome === 'error' ? 'delivery_note_error' : 'delivery_note_sent';
  }
  return documentState(input.isSale, input.outcome);
}

/**
 * Link values of a document to its record.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/l10n_gr_edi_document.py:25-29`
 * (`_l10n_gr_edi_get_document_record_vals`): a `stock.picking` is linked
 * through `picking_id`, any other record through the parent's `move_id`.
 */
export function documentRecordValues(input: {
  isStockPicking: boolean;
  recordId: number;
}): { picking_id: number } | { move_id: number } {
  return input.isStockPicking ? { picking_id: input.recordId } : { move_id: input.recordId };
}

/**
 * XML template rendered for a document.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/l10n_gr_edi_document.py:31-35`
 * (`_l10n_gr_edi_get_xml_template`): a `stock.picking` renders the myDATA
 * invoice template; any other record falls back to the parent (expense
 * classification for purchases, invoice otherwise).
 */
export function documentXmlTemplate(input: {
  isStockPicking: boolean;
  isPurchase: boolean;
}): 'l10n_gr_edi.mydata_invoice' | 'l10n_gr_edi.mydata_expense_classification' {
  if (input.isStockPicking) {
    return 'l10n_gr_edi.mydata_invoice';
  }
  return xmlTemplateForRecord(input.isPurchase);
}

/** One `l10n_gr_edi.document` as the picking summary reads it. */
export interface PickingDocumentSummaryRow {
  state: GreeceDocumentState;
  mydataMark?: string | null;
  attachmentId?: number | null;
}

/**
 * myDATA state, mark and attachment of a picking.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:86-100`
 * (`_compute_from_l10n_gr_edi_document_ids`): documents are read in the model
 * order (`datetime DESC, id DESC`, l10n_gr_edi_document.py:74) and the first
 * `delivery_note_sent` one provides the state, mark and attachment; when
 * documents exist but none was sent, the state is `delivery_note_error`.
 * Pass documents already in that order. Unset values are `null` here.
 */
export function pickingDocumentSummary(documents: readonly PickingDocumentSummaryRow[]): {
  state: DeliveryNoteDocumentState | null;
  mark: string | null;
  attachmentId: number | null;
} {
  for (const document of documents) {
    if (document.state === 'delivery_note_sent') {
      return {
        state: document.state,
        mark: document.mydataMark ?? null,
        attachmentId: document.attachmentId ?? null,
      };
    }
  }
  if (documents.length > 0) {
    return { state: 'delivery_note_error', mark: null, attachmentId: null };
  }
  return { state: null, mark: null, attachmentId: null };
}
