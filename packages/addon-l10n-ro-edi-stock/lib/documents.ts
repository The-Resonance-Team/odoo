// eTransport document mapping of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/stock_picking.py
//   _l10n_ro_edi_stock_get_current_document        :615-620
//   _l10n_ro_edi_stock_get_all_documents           :622-631
//   _l10n_ro_edi_stock_get_last_document           :633-640
//   _l10n_ro_edi_stock_create_document_stock_sent  :642-650
//   ..._stock_sending_failed                      :652-666
//   ..._stock_validated                           :668-680
//   _compute_l10n_ro_edi_stock_current_document_state :354-360
//   _compute_l10n_ro_edi_stock_current_document_uit   :362-368
// and stock_picking_batch.py :227-243, :245-283, :119-133, plus the
// l10n_ro_edi.document _order (l10n_ro_edi/models/ciusro_document.py:7)
// 'datetime DESC, id DESC' and the backend message formatting in
// static/src/components/document_state/document_state_field.js.
//
// The repository relations, fields and attachments are the caller's; this
// module decides selection and plain create values.

import type { StockDocumentState } from './constants';

export interface RoStockDocumentRef {
  readonly id: number;
  /** Odoo datetime string; documents order by 'datetime DESC, id DESC'. */
  readonly datetime: string;
  readonly state: string;
  readonly uit?: string | false | null;
  readonly loadId?: string | false | null;
  readonly message?: string | false | null;
}

/** l10n_ro_edi.document ordering (ciusro_document.py:7). */
export function sortDocuments<T extends RoStockDocumentRef>(documents: readonly T[]): T[] {
  return [...documents].sort(
    (left, right) => right.datetime.localeCompare(left.datetime) || right.id - left.id,
  );
}

/**
 * _l10n_ro_edi_stock_get_current_document (stock_picking.py:615-620,
 * batch.py:227-229): the most recently created document, or Odoo's False.
 */
export function getCurrentDocument<T extends RoStockDocumentRef>(
  documents: readonly T[],
): T | null {
  return sortDocuments(documents)[0] ?? null;
}

/**
 * _l10n_ro_edi_stock_get_all_documents (stock_picking.py:622-631,
 * batch.py:231-237): documents in any of the given states; a string is one
 * state.
 */
export function getAllDocuments<T extends RoStockDocumentRef>(
  documents: readonly T[],
  states: string | readonly string[],
): T[] {
  const wanted = typeof states === 'string' ? [states] : states;
  return documents.filter((document) => wanted.includes(document.state));
}

/**
 * _l10n_ro_edi_stock_get_last_document (stock_picking.py:633-640,
 * batch.py:239-243): the most recent document in the given state, or Odoo's
 * False.
 */
export function getLastDocument<T extends RoStockDocumentRef>(
  documents: readonly T[],
  state: string,
): T | null {
  return sortDocuments(getAllDocuments(documents, state))[0] ?? null;
}

export interface CurrentDocumentInput {
  readonly companyFiscalCountryCode?: string | false | null;
  readonly documents: readonly RoStockDocumentRef[];
}

/**
 * _compute_l10n_ro_edi_stock_current_document_state
 * (stock_picking.py:354-360, batch.py:119-125): the current document's state,
 * only for a Romanian fiscal company.
 */
export function computeCurrentDocumentState(input: CurrentDocumentInput): string | false {
  if (input.companyFiscalCountryCode !== 'RO') {
    return false;
  }
  return getCurrentDocument(input.documents)?.state ?? false;
}

/**
 * _compute_l10n_ro_edi_stock_current_document_uit
 * (stock_picking.py:362-368, batch.py:127-133): the current document's UIT,
 * only for a Romanian fiscal company.
 */
export function computeCurrentDocumentUit(input: CurrentDocumentInput): string | false {
  if (input.companyFiscalCountryCode !== 'RO') {
    return false;
  }
  return getCurrentDocument(input.documents)?.uit || false;
}

/**
 * The document_state field's message getter
 * (document_state_field.js): split the stored message on newlines, drop blank
 * lines, return the only error unchanged and bullet the others.
 */
export function formatDocumentMessage(message?: string | null): string | undefined {
  const errors = message?.split('\n').filter((error: string) => error.trim().length > 0);
  if (errors && errors.length === 1) {
    return errors[0];
  }
  return errors?.map((error: string) => `• ${error}`).join('\n');
}

export interface StockDocumentCreateValues {
  readonly state: StockDocumentState;
  readonly message?: string;
  readonly loadId?: string;
  readonly uit?: string;
  readonly rawXml?: string;
}

export interface StockDocumentXmlInput {
  readonly loadId: string;
  readonly uit: string;
  readonly rawXml: string;
}

/**
 * _l10n_ro_edi_stock_create_document_stock_sent (stock_picking.py:642-650,
 * batch.py:245-253): the sent document keeps the ANAF load id, the UIT and
 * the uploaded XML.
 */
export function planSentDocument(input: StockDocumentXmlInput): StockDocumentCreateValues {
  return {
    state: 'stock_sent',
    loadId: input.loadId,
    uit: input.uit,
    rawXml: input.rawXml,
  };
}

export interface StockDocumentFailedInput {
  readonly message: string;
  readonly loadId?: string | null;
  readonly uit?: string | null;
  readonly rawXml?: string | null;
}

/**
 * _l10n_ro_edi_stock_create_document_stock_sending_failed
 * (stock_picking.py:652-666, batch.py:255-269): the error document stores the
 * message, the optional ANAF ids and the XML only when one was produced
 * (validation errors happen before the XML exists).
 */
export function planSendingFailedDocument(
  input: StockDocumentFailedInput,
): StockDocumentCreateValues {
  const values: StockDocumentCreateValues = {
    state: 'stock_sending_failed',
    message: input.message,
    ...(input.loadId != null ? { loadId: input.loadId } : {}),
    ...(input.uit != null ? { uit: input.uit } : {}),
    ...(input.rawXml != null ? { rawXml: input.rawXml } : {}),
  };
  return values;
}

/**
 * _l10n_ro_edi_stock_create_document_stock_validated
 * (stock_picking.py:668-680, batch.py:271-283): the validated document keeps
 * the ANAF load id, the UIT and the XML.
 */
export function planValidatedDocument(input: StockDocumentXmlInput): StockDocumentCreateValues {
  return {
    state: 'stock_validated',
    loadId: input.loadId,
    uit: input.uit,
    rawXml: input.rawXml,
  };
}
