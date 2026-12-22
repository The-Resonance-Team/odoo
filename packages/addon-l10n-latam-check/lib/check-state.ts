// Check field decisions of Odoo 20 `l10n_latam_check`.
// Sources: odoo-old/addons/l10n_latam_check/models/l10n_latam_check.py and
// wizard/l10n_latam_payment_register_check.py (several computes are repeated
// there verbatim).

import type { CheckIssueState } from './types';

/**
 * Python's `str.zfill(8)`: zeros after a leading sign, before the digits of an
 * unsigned value.
 */
function zfill(value: string, width: number): string {
  if (value.length >= width) return value;
  const sign = value[0] === '+' || value[0] === '-' ? value[0] : '';
  const digits = sign ? value.slice(1) : value;
  return sign + digits.padStart(width - sign.length, '0');
}

/**
 * `_onchange_name` (l10n_latam_check.py:83-86 and
 * l10n_latam_payment_register_check.py:27-30): a set check number is padded to
 * eight characters; an empty value is left alone (Odoo guards with `if name`).
 */
export function formatCheckNumber(name: string | null): string | null {
  return name ? zfill(name, 8) : name;
}

export interface IssueStateInput {
  /** `payment_method_code`, from the payment method line. */
  readonly paymentMethodCode: string | null;
  readonly hasOutstandingLine: boolean;
  readonly amount: number;
  /** `outstanding_line_id.amount_residual`. */
  readonly outstandingAmountResidual: number;
  /**
   * `account_id.account_type` of every line of the moves of the matched debit
   * lines (`outstanding_line_id.matched_debit_ids.debit_move_id.move_id.line_ids`).
   */
  readonly matchedDebitMoveLineAccountTypes: readonly string[];
}

/**
 * `_compute_issue_state` (l10n_latam_check.py:116-131): only own checks with an
 * outstanding line have an issue state. A fully reconciled amount is voided
 * when the reconciliation touched a receivable or payable line, debited
 * otherwise, and handed while an outstanding residual remains.
 */
export function computeIssueState(input: IssueStateInput): CheckIssueState | null {
  if (input.paymentMethodCode !== 'own_checks' || !input.hasOutstandingLine) {
    return null;
  }
  if (input.amount !== 0 && input.outstandingAmountResidual === 0) {
    const reconciledWithPartner = input.matchedDebitMoveLineAccountTypes.some(
      (accountType) => accountType === 'liability_payable' || accountType === 'asset_receivable',
    );
    return reconciledWithPartner ? 'voided' : 'debited';
  }
  return 'handed';
}

/**
 * `_compute_bank_account_id` (l10n_latam_check.py:133-138 and
 * l10n_latam_payment_register_check.py:47-52): a new third-party check defaults
 * to the partner's first bank account; every other check keeps none.
 */
export function computeBankAccountId(
  paymentMethodLineCode: string | null,
  partnerBankAccountIds: readonly bigint[],
): bigint | null {
  return paymentMethodLineCode === 'new_third_party_checks'
    ? (partnerBankAccountIds[0] ?? null)
    : null;
}

/**
 * `_compute_issuer_vat` (l10n_latam_check.py:185-190 and
 * l10n_latam_payment_register_check.py:32-37): a new third-party check copies
 * the partner's VAT; every other check clears it.
 */
export function computeIssuerVat(
  paymentMethodLineCode: string | null,
  partnerVat: string | null,
): string | null {
  return paymentMethodLineCode === 'new_third_party_checks' ? partnerVat : null;
}

/**
 * `_constrains_min_amount` (l10n_latam_check.py:171-176): the amount of a
 * check must be greater than zero. Returns the ValidationError message.
 */
export function minimumCheckAmountError(amount: number): string | null {
  return amount <= 0 ? 'The amount of the check must be greater than 0' : null;
}

/**
 * `_unlink_if_payment_is_draft` (l10n_latam_check.py:209-214): a check cannot
 * be deleted once its payment left draft. Returns the UserError message.
 */
export function checkUnlinkError(paymentStates: readonly string[]): string | null {
  return paymentStates.some((state) => state !== 'draft')
    ? "Can't delete a check if payment is In Process!"
    : null;
}

export interface CleanIssuerVatInput {
  readonly issuerVat: string | null;
  /** `company_id.country_id.code`. */
  readonly companyCountryCode: string | null;
  /**
   * The country VAT module's `compact`, when stdnum has one for the country
   * (`stdnum.util.get_cc_module(code, 'vat')`). Not ported: stdnum is not in
   * this repository, so the caller supplies the module.
   */
  readonly compact: ((vat: string) => string) | null;
}

/**
 * `_clean_issuer_vat` (l10n_latam_check.py:192-198 and
 * l10n_latam_payment_register_check.py:39-45): when both the VAT and a company
 * country are set, the country module compacts the VAT if it can. The module
 * lookup and the FIXME-noted validation stay with the caller.
 */
export function cleanIssuerVat(input: CleanIssuerVatInput): string | null {
  if (!input.issuerVat || !input.companyCountryCode || !input.compact) {
    return input.issuerVat;
  }
  return input.compact(input.issuerVat);
}

export interface VoidMoveOutstandingLine {
  readonly name: string | null;
  readonly dateMaturity: string | null;
  readonly amountCurrency: number;
  readonly currencyId: bigint | null;
  readonly debit: number;
  readonly credit: number;
  readonly partnerId: bigint | null;
  readonly accountId: bigint | null;
  readonly moveJournalId: bigint | null;
}

export interface VoidMoveLineValues {
  readonly name: string;
  readonly dateMaturity: string | null;
  readonly amountCurrency: number;
  readonly currencyId: bigint | null;
  readonly debit: number;
  readonly credit: number;
  readonly partnerId: bigint | null;
  readonly accountId: bigint | null;
}

export interface VoidMoveValues {
  readonly ref: 'Void check';
  readonly journalId: bigint | null;
  readonly lineValues: readonly [VoidMoveLineValues, VoidMoveLineValues];
}

export interface PrepareVoidMoveInput {
  readonly outstandingLine: VoidMoveOutstandingLine;
  /** `payment_id.destination_account_id.id`. */
  readonly paymentDestinationAccountId: bigint | null;
}

/** Odoo's `"Void check %s" % name`: a False name renders as "False". */
function voidLineName(name: string | null): string {
  return `Void check ${name ?? 'False'}`;
}

/**
 * `_prepare_void_move_vals` (l10n_latam_check.py:140-166): the reversal move
 * that cancels an own check's payment entry. The first line takes the payment's
 * destination account, the second the outstanding line's account with every
 * amount negated. `Command.create` is the caller's: the line values are plain
 * objects here.
 */
export function prepareVoidMoveVals(input: PrepareVoidMoveInput): VoidMoveValues {
  const line = input.outstandingLine;
  return {
    ref: 'Void check',
    journalId: line.moveJournalId,
    lineValues: [
      {
        name: voidLineName(line.name),
        dateMaturity: line.dateMaturity,
        amountCurrency: line.amountCurrency,
        currencyId: line.currencyId,
        debit: line.debit,
        credit: line.credit,
        partnerId: line.partnerId,
        accountId: input.paymentDestinationAccountId,
      },
      {
        name: voidLineName(line.name),
        dateMaturity: line.dateMaturity,
        amountCurrency: -line.amountCurrency,
        currencyId: line.currencyId,
        debit: -line.debit,
        credit: -line.credit,
        partnerId: line.partnerId,
        accountId: line.accountId,
      },
    ],
  };
}
