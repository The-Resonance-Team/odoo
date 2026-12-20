// Pure port of the Brazilian decisions in account_move.py and the reversal
// wizard.
//
// Sources: odoo-old/addons/l10n_br/models/account_move.py and
// odoo-old/addons/l10n_br/wizard/account_move_reversal.py (Odoo 20 @
// 67611077d3ee). Recordsets, fields, SQL objects and the document-type data
// stay in the caller: these functions take plain values and return the
// decision.

export interface BrDebitNoteInput {
  readonly state: string;
  readonly countryCode: string | null;
  /** `debit_origin_id.l10n_latam_document_type_id.id` or null. */
  readonly debitOriginDocumentTypeId: number | null;
}

/**
 * `_compute_l10n_latam_document_type` for Brazil (account_move.py:8-17): a
 * draft Brazilian debit note reuses its origin's document type. Returns that
 * id, or null when the move is not in the Brazilian debit-note set (the base
 * compute then owns it).
 */
export function brDebitNoteDocumentType(input: BrDebitNoteInput): number | null {
  if (
    input.state === 'draft' &&
    input.countryCode === 'BR' &&
    input.debitOriginDocumentTypeId !== null
  ) {
    return input.debitOriginDocumentTypeId;
  }
  return null;
}

export interface BrFirstProductInput {
  readonly countryCode: string | null;
  readonly useDocuments: boolean;
  /** Number of invoice lines with a product. */
  readonly productLineCount: number;
  /** `product_id.type` of the single product line: 'service', 'consu', ... */
  readonly firstProductType: string | null;
  readonly currentDocumentTypeId: number | null;
  /** `l10n_br.dt_SE` id (Electronic Service Invoice). */
  readonly serviceDocumentTypeId: number;
  /** `l10n_br.dt_55` id (Electronic Invoice NF-e). */
  readonly goodsDocumentTypeId: number;
}

/**
 * `_onchange_l10n_br_invoice_line_ids` (account_move.py:19-33): with exactly
 * one product line in Brazil, a service product selects `dt_SE`, any other
 * truthy product type selects `dt_55`, and otherwise the current type stays.
 */
export function brDocumentTypeForFirstProduct(input: BrFirstProductInput): number | null {
  if (input.countryCode !== 'BR' || !input.useDocuments || input.productLineCount !== 1) {
    return input.currentDocumentTypeId;
  }
  if (input.firstProductType === 'service') {
    return input.serviceDocumentTypeId;
  }
  if (input.firstProductType) {
    return input.goodsDocumentTypeId;
  }
  return input.currentDocumentTypeId;
}

/**
 * `_get_last_sequence_domain` (account_move.py:34-40): in Brazil with LATAM
 * documents the sequence search also filters on the document type, using 0
 * when unset. Returns that id, or null when no extra condition applies.
 */
export function brLastSequenceDocumentType(
  countryCode: string | null,
  useDocuments: boolean,
  documentTypeId: number | null,
): number | null {
  return countryCode === 'BR' && useDocuments ? (documentTypeId ?? 0) : null;
}

/**
 * `_get_name_invoice_report` (account_move.py:41-46): the Brazilian invoice
 * report xmlid, or null to keep the base one.
 */
export function brNameInvoiceReport(countryCode: string | null): string | null {
  return countryCode === 'BR' ? 'l10n_br.report_invoice_document' : null;
}

/**
 * `_compute_document_type` in the reversal wizard
 * (wizard/account_move_reversal.py:7-19): a reversal of a Brazilian move keeps
 * the move's document type. Returns it, or null when the wizard has none or
 * the move is not Brazilian.
 */
export function brReversalDocumentType(
  reversalDocumentTypeId: number | null,
  moveCountryCode: string | null,
  moveDocumentTypeId: number | null,
): number | null {
  if (reversalDocumentTypeId === null || moveCountryCode !== 'BR') {
    return null;
  }
  return moveDocumentTypeId;
}
