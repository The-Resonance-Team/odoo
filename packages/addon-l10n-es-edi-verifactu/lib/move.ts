// Decisions of the account.move / account.move.send integration.
import type { PartnerIdValues, VerifactuMoveType } from './types';

/**
 * `verifactu_move_type` in `_l10n_es_edi_verifactu_get_record_values`
 * (account_move.py:193-206): a substituted customer invoice is a substitution, regular
 * invoices and vendor bills are plain invoices, a refund of a substituted invoice is the
 * intermediate reversal, everything else is an incremental correction.
 */
export function verifactuMoveType(input: {
  moveType: string;
  hasSubstitutedMove: boolean;
  reversedMoveHasSubstitutionDocuments: boolean;
}): VerifactuMoveType {
  if (input.moveType === 'out_invoice' && input.hasSubstitutedMove)
    return 'correction_substitution';
  if (input.moveType === 'out_invoice' || input.moveType === 'in_invoice') return 'invoice';
  if (input.moveType === 'out_refund' && input.reversedMoveHasSubstitutionDocuments) {
    return 'reversal_for_substitution';
  }
  return 'correction_incremental';
}

/** `sign` of the record values (account_move.py:213): -1 for a refund. */
export function moveSign(moveType: string): number {
  return moveType === 'out_refund' ? -1 : 1;
}

/**
 * `_l10n_es_edi_verifactu_get_obligado_partner` (account_move.py:275-283): the vendor is the
 * ObligadoEmision of a self-billing vendor bill, otherwise the company's partner.
 */
export function obligadoPartner(input: {
  isSelfBilling: boolean;
  companyPartner: PartnerIdValues;
  commercialPartner: PartnerIdValues;
}): PartnerIdValues {
  return input.isSelfBilling ? input.commercialPartner : input.companyPartner;
}

/**
 * `_reverse_moves` override (account_move.py:285-295): the cancellation half of a
 * substitution keeps a plain invoice type (F1/F2) instead of the rectificativa type.
 * Returns the type to force, or null when nothing is overridden.
 */
export function reverseMoveInvoiceType(input: {
  cancel: boolean;
  invoiceType: string | null;
}): string | null {
  if (!input.cancel) return null;
  return input.invoiceType === 'F2' || input.invoiceType === 'R5' ? 'F2' : 'F1';
}

/**
 * `_modify_default_reverse_values` (wizard/account_move_reversal.py:7-14): a substitution
 * reversal is a rectificativa (R4, or R5 for a simplified origin).
 */
export function reverseWizardInvoiceType(originInvoiceType: string | null): 'R4' | 'R5' {
  return originInvoiceType === 'F2' || originInvoiceType === 'R5' ? 'R5' : 'R4';
}

/** One `account.move` reduced to the flags `_l10n_es_edi_verifactu_get_move_info` reads. */
export interface MoveInfoInput {
  required: boolean;
  waiting: boolean;
  registered: boolean;
}

export interface MoveInfo<T extends MoveInfoInput> {
  verifactuMoves: T[];
  waitingMoves: T[];
  registeredMoves: T[];
  movesToSend: T[];
}

/**
 * `_l10n_es_edi_verifactu_get_move_info` (account_move_send.py:9-22): splits the moves into
 * Veri*Factu moves, those waiting to send and those already registered; the rest is to send.
 */
export function getMoveInfo<T extends MoveInfoInput>(moves: T[]): MoveInfo<T> {
  const verifactuMoves = moves.filter((move) => move.required);
  const waitingMoves = verifactuMoves.filter((move) => move.waiting);
  const registeredMoves = verifactuMoves.filter((move) => move.registered);
  const movesToSend = verifactuMoves.filter((move) => !move.waiting && !move.registered);
  return { verifactuMoves, waitingMoves, registeredMoves, movesToSend };
}

/** `_is_es_verifactu_applicable` (account_move_send.py:24-25). */
export function isEsVerifactuApplicable(move: MoveInfoInput): boolean {
  return move.required;
}

/**
 * `_compute_display_send_button` (account_move.py:263-273): a posted vendor bill on a
 * self-billing journal of a Veri*Factu Spanish company always shows the send button.
 * Returns the value to use, given the super compute's value.
 */
export function displaySendButton(input: {
  superValue: boolean;
  moveType: string;
  state: string;
  journalIsSelfBilling: boolean;
  companyFiscalCountryCode: string;
  verifactuRequired: boolean;
}): boolean {
  if (
    (input.moveType === 'in_invoice' || input.moveType === 'in_refund') &&
    input.state === 'posted' &&
    input.journalIsSelfBilling &&
    input.companyFiscalCountryCode === 'ES' &&
    input.verifactuRequired
  ) {
    return true;
  }
  return input.superValue;
}

/**
 * `_l10n_es_get_tax_applicability` override (account_move.py:69-81): without Veri*Factu
 * there is no applicability. Returns `false` (Odoo) when not required.
 */
export function taxApplicabilityForMove(input: {
  verifactuRequired: boolean;
  applicability: string | null;
}): string | null | false {
  if (!input.verifactuRequired) return false;
  return input.applicability;
}

/**
 * `_compute_l10n_es_edi_verifactu_required_in_prod` (wizard/account_resequence.py:11-17):
 * a banner is shown when a move is Spanish and Veri*Factu required while any company of the
 * moves is not in the test environment.
 */
export function requiredInProd(input: {
  moves: Array<{ countryCode: string | null; verifactuRequired: boolean }>;
  companies: Array<{ testEnvironment: boolean }>;
}): boolean {
  const anyMove = input.moves.some((move) => move.countryCode === 'ES' && move.verifactuRequired);
  const anyRealCompany = input.companies.some((company) => !company.testEnvironment);
  return anyMove && anyRealCompany;
}

/**
 * `_get_move_constraints` (account_move_send.py:125-137): a posted self-billing vendor bill
 * of a Spanish Veri*Factu company drops the `move_type` constraint.
 */
export function dropsMoveTypeConstraint(input: {
  journalIsSelfBilling: boolean;
  state: string;
  companyFiscalCountryCode: string;
  verifactuRequired: boolean;
}): boolean {
  return (
    input.journalIsSelfBilling &&
    input.state === 'posted' &&
    input.companyFiscalCountryCode === 'ES' &&
    input.verifactuRequired
  );
}
