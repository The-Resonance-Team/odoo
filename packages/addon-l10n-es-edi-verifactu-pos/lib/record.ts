// POS order record values: the plain-value input of the Veri*Factu document renderer.
import { documentsState, lastDocument } from './documents';
import type {
  PosInvoiceType,
  PosOrderState,
  RecordIdentifier,
  RefundReason,
  VerifactuDocumentLike,
  VerifactuDocumentType,
  VerifactuMoveType,
  VerifactuPosState,
} from './types';

/** Python `str.zfill`: the sign, when present, stays in front of the zeroes. */
function zfill(value: string, width: number): string {
  if (value.length >= width) return value;
  const sign = value.startsWith('-') || value.startsWith('+') ? value[0]! : '';
  const body = sign ? value.slice(1) : value;
  return sign + body.padStart(width - sign.length, '0');
}

/**
 * `_l10n_es_edi_verifactu_get_simplified_invoice_name`
 * (l10n_es_edi_verifactu_pos/models/pos_order.py:278-279): `<config id>/<sequence padded to 6>`.
 */
export function simplifiedInvoiceName(configId: number | string, sequenceNumber: number): string {
  return `${configId}/${zfill(String(sequenceNumber), 6)}`;
}

/**
 * `l10n_es_edi_verifactu_get_invoice_name`
 * (l10n_es_edi_verifactu_pos/models/pos_order.py:281-284): the invoice name when the order has
 * an invoice, the simplified name otherwise. `invoice` is `null` when `account_move` is empty.
 */
export function posOrderInvoiceName(input: {
  readonly invoice: { readonly name: string } | null;
  readonly configId: number | string;
  readonly sequenceNumber: number;
}): string {
  if (input.invoice) return input.invoice.name;
  return simplifiedInvoiceName(input.configId, input.sequenceNumber);
}

/**
 * `_l10n_es_edi_verifactu_check` (l10n_es_edi_verifactu_pos/models/pos_order.py:114-124):
 * records need a paid, posted or invoiced order, and an invoiced order can only be
 * cancelled, not submitted again.
 */
export function posOrderCheck(input: {
  readonly orderState: PosOrderState;
  readonly cancellation: boolean;
}): string[] {
  const errors: string[] = [];
  if (!['paid', 'done', 'invoiced'].includes(input.orderState)) {
    errors.push(
      'Veri*Factu documents can only be generated for paid, posted or invoiced Point of Sale Orders.',
    );
  }
  if (input.orderState === 'invoiced' && !input.cancellation) {
    errors.push(
      'Veri*Factu documents can only be generated for invoiced Point of Sale Orders for cancellation purpose.',
    );
  }
  return errors;
}

/** The `document_vals` mapping of a record (l10n_es_edi_verifactu_pos/models/pos_order.py:136-140). */
export interface PosRecordDocumentValues {
  readonly posOrderId: number | string;
  readonly companyId: number | string;
  readonly documentType: VerifactuDocumentType;
}

/** The refunded order as seen from the POS record values (pos_order.py:152-157). */
export interface PosRecordRefundedOrder {
  readonly documents: readonly VerifactuDocumentLike[];
  /** Documents of the refunded order's invoice; `null` when it was not invoiced. */
  readonly invoiceDocuments: readonly VerifactuDocumentLike[] | null;
}

/** Plain-value input of `posRecordValues`. */
export interface PosRecordValuesInput {
  readonly companyId: number | string;
  readonly orderId: number | string;
  readonly cancellation: boolean;
  readonly orderState: PosOrderState;
  readonly documents: readonly VerifactuDocumentLike[];
  readonly refundedOrder: PosRecordRefundedOrder | null;
  readonly refundReason: RefundReason | null;
  /** `date_order` as an ISO date or datetime; only its date part is used. */
  readonly dateOrder: string;
  readonly configId: number | string;
  readonly sequenceNumber: number;
  readonly partner: unknown;
  readonly taxApplicability: string | null;
  /** Already-computed `_get_tax_details` value; the tax engine is `pkg-tax` and out of scope here. */
  readonly taxDetails?: unknown;
}

/**
 * `_l10n_es_edi_verifactu_get_record_values`
 * (l10n_es_edi_verifactu_pos/models/pos_order.py:126-187) with the ORM records replaced by
 * ids and plain values. Odoo returns early with only the document values when the order
 * check fails, so the optional fields are absent in that case, exactly like the Odoo dict.
 * Odoo's `False` for an unset value is `null` here.
 */
export interface PosRecordValues {
  readonly cancellation: boolean;
  readonly documentValues: PosRecordDocumentValues;
  readonly errors: readonly string[];
  readonly rejectedBefore?: boolean;
  readonly verifactuState?: VerifactuPosState | null;
  readonly deliveryDate?: false;
  readonly description?: null;
  readonly invoiceDate?: string | null;
  readonly isSimplified?: boolean;
  readonly verifactuMoveType?: VerifactuMoveType;
  readonly sign?: 1 | -1;
  readonly name?: string;
  readonly partner?: unknown;
  readonly invoiceType?: PosInvoiceType | null;
  readonly refundedDocument?: VerifactuDocumentLike | null;
  readonly substitutedDocument?: null;
  readonly substitutedDocumentReversalDocument?: null;
  readonly documents?: readonly VerifactuDocumentLike[];
  readonly recordIdentifier?: RecordIdentifier | null;
  readonly l10nEsApplicability?: string | null;
  readonly taxDetails?: unknown;
}

function datePart(value: string): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1]! : null;
}

/**
 * `_l10n_es_edi_verifactu_get_record_values`
 * (l10n_es_edi_verifactu_pos/models/pos_order.py:126-187): order check first, then the
 * document/refund decisions. `refundedDocument` comes from the refunded order's invoice
 * documents when it was invoiced, from its POS documents otherwise (pos_order.py:152-157).
 */
export function posRecordValues(input: PosRecordValuesInput): PosRecordValues {
  const documentType: VerifactuDocumentType = input.cancellation ? 'cancellation' : 'submission';
  const documentValues: PosRecordDocumentValues = {
    posOrderId: input.orderId,
    companyId: input.companyId,
    documentType,
  };
  const errors = posOrderCheck({ orderState: input.orderState, cancellation: input.cancellation });
  if (errors.length) {
    return { cancellation: input.cancellation, documentValues, errors };
  }

  const refundedOrder = input.refundedOrder;
  const refundedDocuments = refundedOrder
    ? (refundedOrder.invoiceDocuments ?? refundedOrder.documents)
    : null;
  const isSimplified = !refundedOrder || input.refundReason === 'R5';

  return {
    cancellation: input.cancellation,
    documentValues,
    errors,
    rejectedBefore: lastDocument(input.documents, documentType)?.state === 'rejected',
    verifactuState: documentsState(input.documents),
    deliveryDate: false,
    description: null,
    invoiceDate: datePart(input.dateOrder),
    isSimplified,
    verifactuMoveType: refundedOrder ? 'correction_incremental' : 'invoice',
    sign: refundedOrder ? -1 : 1,
    name: simplifiedInvoiceName(input.configId, input.sequenceNumber),
    partner: input.partner,
    invoiceType: refundedOrder ? input.refundReason : isSimplified ? 'F2' : 'F1',
    refundedDocument: refundedDocuments ? lastDocument(refundedDocuments, 'submission') : null,
    substitutedDocument: null,
    substitutedDocumentReversalDocument: null,
    documents: input.documents,
    recordIdentifier: lastDocument(input.documents, 'submission')?.recordIdentifier ?? null,
    l10nEsApplicability: input.taxApplicability,
    ...(input.taxDetails === undefined ? {} : { taxDetails: input.taxDetails }),
  };
}
