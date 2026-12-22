import type { MoveState, MoveType } from './types';

export type LatamMoveCheckCode = 'missing_document_type' | 'missing_document_number';

/** One raised LATAM constraint, as a value instead of an exception. */
export interface LatamMoveCheckError {
  readonly code: LatamMoveCheckCode;
  readonly message: string;
  readonly moveIds: readonly number[];
}

export interface LatamMoveCheckFacts {
  readonly id: number;
  readonly useDocuments: boolean;
  readonly state: MoveState;
  readonly documentTypeId: number | null;
  readonly documentNumber: string | null;
  readonly manualDocumentNumber: boolean;
}

/** Python's str() of a list of ids, which Odoo interpolates with %s. */
function formatIdList(ids: readonly number[]): string {
  return `[${ids.join(', ')}]`;
}

/**
 * `_check_l10n_latam_documents` (account_move.py:177-196): posted moves in a
 * documents journal need a document type, and a manual-number move also needs
 * a document number. Returns the first ValidationError (document type before
 * number), or null.
 */
export function checkPostedLatamDocuments(
  moves: readonly LatamMoveCheckFacts[],
): LatamMoveCheckError | null {
  const validated = moves.filter((move) => move.useDocuments && move.state === 'posted');
  const withoutDocumentType = validated.filter((move) => move.documentTypeId === null);
  if (withoutDocumentType.length > 0) {
    const moveIds = withoutDocumentType.map((move) => move.id);
    return {
      code: 'missing_document_type',
      message: `The journal require a document type but not document type has been selected on invoices ${formatIdList(moveIds)}.`,
      moveIds,
    };
  }
  const withoutNumber = validated.filter(
    (move) => !move.documentNumber && move.manualDocumentNumber,
  );
  if (withoutNumber.length > 0) {
    const moveIds = withoutNumber.map((move) => move.id);
    return {
      code: 'missing_document_number',
      message: `Please set the document number on the following invoices ${formatIdList(moveIds)}.`,
      moveIds,
    };
  }
  return null;
}

export interface InvoiceTypeDocumentTypeInput {
  readonly internalType: string | null;
  readonly moveType: MoveType | string;
}

/**
 * `_check_invoice_type_document_type` (account_move.py:198-206): a debit note
 * or invoice document type cannot be used on a refund, and a credit note
 * cannot be used on an invoice. Moves without an internal type are skipped.
 * Returns the first ValidationError message or null; the second message keeps
 * Odoo's "a invoice" wording.
 */
export function checkInvoiceTypeDocumentType(input: InvoiceTypeDocumentTypeInput): string | null {
  const { internalType, moveType } = input;
  if (!internalType) {
    return null;
  }
  if (
    (internalType === 'debit_note' || internalType === 'invoice') &&
    (moveType === 'out_refund' || moveType === 'in_refund')
  ) {
    return `You can not use a ${internalType} document type with a refund invoice`;
  }
  if (internalType === 'credit_note' && (moveType === 'out_invoice' || moveType === 'in_invoice')) {
    return `You can not use a ${internalType} document type with a invoice`;
  }
  return null;
}

export interface ReceiptPostInput {
  readonly useDocuments: boolean;
  readonly moveType: MoveType | string;
  readonly name: string | null;
}

/**
 * `_post` receipt guard (account_move.py:171-175): a documents move without a
 * name yet (Odoo False or '/') cannot be a receipt. Returns the UserError
 * message including its trailing space, or null.
 */
export function receiptPostError(input: ReceiptPostInput): string | null {
  if (!input.useDocuments || (input.name && input.name !== '/')) {
    return null;
  }
  if (input.moveType === 'in_receipt' || input.moveType === 'out_receipt') {
    return 'We do not accept the usage of document types on receipts yet. ';
  }
  return null;
}
