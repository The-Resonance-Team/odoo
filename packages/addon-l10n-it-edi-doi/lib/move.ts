// `account.move` Declaration of Intent decisions.
//
// Source: odoo-old/addons/l10n_it_edi_doi/models/account_move.py (pinned
// Odoo 20). Compute methods are reduced to the decision they make; ORM
// writes, stored computes and record iteration are the caller's.

import type { DoiTaxRef } from './types';

/** `account.move.get_sale_types` (account_move.py:7397-7398), receipts excluded. */
export const SALE_MOVE_TYPES: readonly string[] = ['out_invoice', 'out_refund'];

/** `account.move.get_outbound_types` (account_move.py:7418-7419), receipts included. */
const OUTBOUND_MOVE_TYPES: readonly string[] = ['in_invoice', 'out_refund', 'in_receipt'];

/**
 * `_compute_direction_sign` (account_move.py:1196-1201): entries and
 * outbound moves are 1, the rest -1.
 */
export function moveDirectionSign(moveType: string): 1 | -1 {
  return moveType === 'entry' || OUTBOUND_MOVE_TYPES.includes(moveType) ? 1 : -1;
}

/** `_compute_l10n_it_edi_doi_date` (:42-45): invoice date, else today. */
export function moveDoiDate(invoiceDate: string | null, today: string): string {
  return invoiceDate ?? today;
}

/** `_compute_l10n_it_edi_doi_use` (:47-54): selected, or an Italian sale document. */
export function moveDoiUse(
  declarationId: number | null,
  countryCode: string | null,
  moveType: string,
): boolean {
  return Boolean(declarationId) || (countryCode === 'IT' && SALE_MOVE_TYPES.includes(moveType));
}

/** The decision `_compute_l10n_it_edi_doi_id` (:56-74) makes for one document. */
export interface DeclarationSelectionInput {
  readonly use: boolean;
  readonly state: string;
  readonly currentId: number | null;
  /** `_get_validity_warnings` of the current declaration, [] when none is set. */
  readonly currentValidityWarnings: readonly string[];
  /** The `_fetch_valid_declaration_of_intent` result, when a lookup is needed. */
  readonly fetchedId: number | null;
}

/**
 * `_compute_l10n_it_edi_doi_id` (:56-74), shared verbatim by `sale.order`
 * (sale_order.py:53-71): clear unless in use or already set on a non-draft
 * document; keep a manually set declaration while it is still valid;
 * otherwise take the fetched one.
 */
export function selectDeclaration(input: DeclarationSelectionInput): number | null {
  if (!input.use || (input.state !== 'draft' && input.currentId === null)) {
    return null;
  }
  if (input.currentId !== null && input.currentValidityWarnings.length === 0) {
    return input.currentId;
  }
  return input.fetchedId;
}

/** The line values `_compute_l10n_it_edi_doi_amount` reads (:76-96). */
export interface DoiAmountLine {
  readonly taxIds: readonly number[];
  readonly priceSubtotal: number;
}

/**
 * `_compute_l10n_it_edi_doi_amount` (:76-96): signed subtotal of the lines
 * carrying the Declaration of Intent tax, 0 without tax or declaration.
 */
export function moveDoiAmount(
  lines: readonly DoiAmountLine[],
  declarationTaxId: number | null,
  declarationSelected: boolean,
  directionSign: 1 | -1,
): number {
  if (declarationTaxId === null || !declarationSelected) {
    return 0;
  }
  const subtotal = lines
    .filter((line) => line.taxIds.includes(declarationTaxId))
    .reduce((total, line) => total + line.priceSubtotal, 0);
  return subtotal * -directionSign;
}

/**
 * `_compute_fiscal_position_id` (:145-151): the declaration fiscal position
 * wins when both it and a declaration are set.
 */
export function declarationFiscalPosition(
  baseFiscalPositionId: number | null,
  companyDeclarationFiscalPositionId: number | null,
  declarationId: number | null,
): number | null {
  if (companyDeclarationFiscalPositionId !== null && declarationId !== null) {
    return companyDeclarationFiscalPositionId;
  }
  return baseFiscalPositionId;
}

/** What `_post` (:175-200) checks per move. */
export interface MovePostCheckInput {
  readonly declarationSelected: boolean;
  /** `_get_validity_warnings(..., only_blocking=True)` for the declaration. */
  readonly blockingValidityWarnings: readonly string[];
  readonly declarationTax: DoiTaxRef | null;
  readonly lines: readonly { readonly taxIds: readonly number[] }[];
}

/**
 * `_post` (:175-200): blocking warnings, and the tax-without-declaration
 * error. The `UserError` raise is the caller's.
 */
export function movePostErrors(input: MovePostCheckInput): string[] {
  const errors: string[] = [];
  if (input.declarationSelected) {
    errors.push(...input.blockingValidityWarnings);
  }
  const tax = input.declarationTax;
  if (tax === null) {
    return errors;
  }
  const declarationLines = input.lines.filter((line) => line.taxIds.includes(tax.id));
  if (declarationLines.length > 0 && !input.declarationSelected) {
    errors.push(
      `Given the tax ${tax.name} is applied, there should be a Declaration of Intent selected.`,
    );
  }
  return errors;
}
