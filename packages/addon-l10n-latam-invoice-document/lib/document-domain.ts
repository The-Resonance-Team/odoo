import type { Domain, LatamInternalType, MoveState, MoveType } from './types';

export interface DocumentsDomainInput {
  readonly moveType: MoveType | string;
  readonly hasDebitOrigin: boolean;
  /** `company_id.account_fiscal_country_id.id`; null is Odoo's False. */
  readonly companyFiscalCountryId: number | null;
}

/**
 * `_get_l10n_latam_documents_domain` internal types (account_move.py:208-218):
 * refunds take credit notes, invoices take invoices and debit notes, a debit
 * origin narrows everything to debit notes, and 'all' is always appended.
 */
export function latamInternalTypes(
  input: Pick<DocumentsDomainInput, 'moveType' | 'hasDebitOrigin'>,
): readonly LatamInternalType[] {
  let internalTypes: LatamInternalType[] = [];
  if (input.moveType === 'out_refund' || input.moveType === 'in_refund') {
    internalTypes = ['credit_note'];
  } else if (input.moveType === 'out_invoice' || input.moveType === 'in_invoice') {
    internalTypes = ['invoice', 'debit_note'];
  }
  if (input.hasDebitOrigin) {
    internalTypes = ['debit_note'];
  }
  internalTypes.push('all');
  return internalTypes;
}

/**
 * `_get_l10n_latam_documents_domain` (account_move.py:208-219): the search
 * domain of the document types available to one move.
 */
export function documentsDomain(input: DocumentsDomainInput): Domain {
  return [
    ['internal_type', 'in', latamInternalTypes(input)],
    ['country_id', '=', input.companyFiscalCountryId],
  ];
}

export interface AvailableDocumentTypesInput {
  readonly hasJournal: boolean;
  readonly useDocuments: boolean;
  readonly hasPartner: boolean;
}

/**
 * `_compute_l10n_latam_available_document_types` filter
 * (account_move.py:221-225): only a move with a journal that uses documents and
 * a partner searches its available types.
 */
export function shouldSearchAvailableDocumentTypes(input: AvailableDocumentTypesInput): boolean {
  return input.hasJournal && input.useDocuments && input.hasPartner;
}

export interface MoveDocumentTypeFilterInput {
  readonly state: MoveState;
  readonly moveType: MoveType | string;
  readonly postedBefore: boolean;
}

/**
 * `_compute_l10n_latam_document_type` filter (account_move.py:227-229):
 * drafts only; for customer invoices and refunds a move that was posted before
 * is not recomputed.
 */
export function shouldComputeMoveDocumentType(input: MoveDocumentTypeFilterInput): boolean {
  if (input.state !== 'draft') {
    return false;
  }
  if (input.moveType === 'out_invoice' || input.moveType === 'out_refund') {
    return !input.postedBefore;
  }
  return true;
}

export interface SelectDocumentTypeInput {
  /** `l10n_latam_available_document_type_ids._origin`, in search order. */
  readonly available: readonly {
    readonly id: number;
    readonly internalType: LatamInternalType | null;
  }[];
  readonly currentId: number | null;
  readonly hasDebitOrigin: boolean;
}

/**
 * `_compute_l10n_latam_document_type` selection (account_move.py:228-234):
 * a debit origin keeps only debit notes, and the current type is kept when it
 * is still available; otherwise the first available type wins, or null.
 */
export function selectMoveDocumentType(input: SelectDocumentTypeInput): number | null {
  const documentTypes = input.hasDebitOrigin
    ? input.available.filter((documentType) => documentType.internalType === 'debit_note')
    : input.available;
  if (input.currentId !== null && documentTypes.some((t) => t.id === input.currentId)) {
    return input.currentId;
  }
  return documentTypes.length > 0 ? documentTypes[0].id : null;
}
