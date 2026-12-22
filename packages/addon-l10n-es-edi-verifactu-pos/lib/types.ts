// Plain-value shapes shared by the Veri*Factu POS modules. Odoo passes ORM recordsets
// around; the port replaces them with ids, plain objects and structural stand-ins so the
// behavior stays database-free (packages/README.md, deep modules).

/**
 * `state` selection of `pos.order` (point_of_sale/models/pos_order.py:358-360) plus the
 * `invoiced` value the addon reads (l10n_es_edi_verifactu_pos/models/pos_order.py:118-122).
 */
export type PosOrderState = 'draft' | 'cancel' | 'paid' | 'done' | 'invoiced';

/** `document_type` selection of `l10n_es_edi_verifactu.document` (l10n_es_edi_verifactu/models/verifactu_document.py:126-132). */
export type VerifactuDocumentType = 'submission' | 'cancellation';

/** `state` selection of `l10n_es_edi_verifactu.document` (l10n_es_edi_verifactu/models/verifactu_document.py:160-178). */
export type VerifactuDocumentState = 'invalid' | 'rejected' | 'registered_with_errors' | 'accepted';

/** `l10n_es_edi_verifactu_state` selection of `pos.order` (l10n_es_edi_verifactu_pos/models/pos_order.py:17-32). */
export type VerifactuPosState = VerifactuDocumentState | 'cancelled';

/** `verifactu_move_type` values a POS record can produce (l10n_es_edi_verifactu_pos/models/pos_order.py:169). */
export type VerifactuMoveType = 'invoice' | 'correction_incremental';

/** Refund reasons of `l10n_es` (l10n_es/models/account_move.py:168-177). */
export type RefundReason = 'R1' | 'R2' | 'R3' | 'R4' | 'R5';

/** `invoice_type` of a POS record: F1/F2 for sales, a refund reason for refunds (pos_order.py:175). */
export type PosInvoiceType = 'F1' | 'F2' | RefundReason;

/** Bootstrap-style warning level of the Veri*Factu warning (pos_order.py:63-75). */
export type WarningLevel = 'warning' | 'danger' | 'info';

/**
 * The subset of `_extract_record_identifiers` the AEAT QR URL needs
 * (l10n_es_edi_verifactu/models/verifactu_document.py:227-257). AEAT field names are kept
 * because they are payload keys.
 */
export interface RecordIdentifier {
  readonly IDEmisorFactura?: string;
  readonly NumSerieFactura?: string;
  readonly FechaExpedicionFactura?: string;
  readonly ImporteTotal?: string;
  readonly [key: string]: string | null | undefined;
}

/**
 * One `l10n_es_edi_verifactu.document` reduced to the values the POS decisions read.
 * Arrays are expected in Odoo's `_order` (`create_date DESC, id DESC`,
 * l10n_es_edi_verifactu/models/verifactu_document.py:108), the order of
 * `recordset.sorted()`.
 */
export interface VerifactuDocumentLike {
  readonly documentType: VerifactuDocumentType;
  readonly state: VerifactuDocumentState | null;
  readonly hasJsonAttachment?: boolean;
  readonly errors?: string | null;
  /** Record identifier extracted from the JSON document (verifactu_document.py:221-225). */
  readonly recordIdentifier?: RecordIdentifier | null;
  /** `TipoFactura` of the JSON RegistroAlta, when the document has one (pos_order.py:180). */
  readonly invoiceType?: string | null;
}

/** One `account.tax` reduced to the fields the hierarchy flattening reads (account/models/account_tax.py:877-903). */
export interface TaxLike {
  readonly id: number | string;
  readonly sequence?: number;
  readonly amountType?: string;
  readonly childrenTaxIds?: readonly TaxLike[];
  readonly l10nEsType?: string | null;
  readonly l10nEsApplicability?: string | null;
}
