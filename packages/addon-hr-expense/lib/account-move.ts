// Pure ports of the hr_expense account.move extensions.
// Source: odoo-old/addons/hr_expense/models/account_move.py (pinned
// 67611077d3ee)
//   _compute_nb_expenses                            :17-19
//   _compute_commercial_partner_id                  :22-31
//   _compute_bill_paid_by_employee                  :34-37
//   _check_expense_ids                              :39-44
//   _compute_needed_terms                           :86-105
//   _prepare_product_base_line_for_taxes_computation :107-113
// The ORM reads, the writes and the reconciliation stay in the caller; the
// check returns the message Odoo raises.

import type { BaseLineInput } from '@odoo/pkg-tax';

/** _compute_nb_expenses (:17-19): the number of linked expenses. */
export function computeNbExpenses(expenseIds: readonly bigint[]): number {
  return expenseIds.length;
}

export interface CommercialPartnerIdValues {
  /** The move has an expense paid by the employee (`own_account`). */
  readonly hasOwnAccountExpense: boolean;
  readonly partnerId: bigint | null;
  /** `partner_id.commercial_partner_id`. */
  readonly partnerCommercialPartnerId: bigint | null;
  /** `company_id.partner_id`. */
  readonly companyPartnerId: bigint | null;
}

export interface CommercialPartnerIdResult {
  /** False: the move is not an own-account expense move, the caller runs the standard compute. */
  readonly assign: boolean;
  readonly commercialPartnerId: bigint | null;
}

/**
 * _compute_commercial_partner_id (:22-31): for an own-account expense move the
 * commercial partner is the partner's commercial partner, unless that is the
 * company itself, in which case the partner is kept.
 */
export function computeCommercialPartnerId(
  values: CommercialPartnerIdValues,
): CommercialPartnerIdResult {
  if (!values.hasOwnAccountExpense) return { assign: false, commercialPartnerId: null };
  const commercialPartnerId =
    values.partnerCommercialPartnerId !== values.companyPartnerId
      ? values.partnerCommercialPartnerId
      : values.partnerId;
  return { assign: true, commercialPartnerId };
}

/**
 * _compute_bill_paid_by_employee (:34-37): an existing bill whose linked
 * expenses are not all company-paid. Odoo's `set` order is irrelevant to `any`.
 */
export function computeBillPaidByEmployee(paymentModes: readonly (string | null)[]): boolean {
  return paymentModes.length > 0 && paymentModes.some((mode) => mode !== 'company_account');
}

/**
 * _check_expense_ids (:39-44): a company-paid expense needs its own journal
 * entry, so a move cannot group it with another expense. Returns the constraint
 * message, null when valid.
 */
export function checkExpenseIds(paymentModes: readonly (string | null)[]): string | null {
  if (paymentModes.includes('company_account') && paymentModes.length > 1) {
    return 'Each expense paid by the company must have a distinct and dedicated journal entry.';
  }
  return null;
}

export interface NeededTermsLine {
  readonly balance: number;
  readonly amountCurrency: number;
}

export interface NeededTermsValues {
  readonly moveId: bigint;
  /** `fields.Date.context_today(move.expense_ids)`. */
  readonly today: string;
  /** `move.payment_reference`. */
  readonly paymentReference: string | null;
  /** `expense_ids._get_expense_account_destination()`. */
  readonly accountId: bigint | null;
  /** `move.line_ids.filtered(lambda l: l.display_type != 'payment_term')`. */
  readonly termLines: readonly NeededTermsLine[];
}

export interface NeededTermsResult {
  readonly term: {
    readonly moveId: bigint;
    readonly dateMaturity: string;
  };
  readonly line: {
    readonly balance: number;
    readonly amountCurrency: number;
    readonly name: string;
    readonly accountId: bigint | null;
  };
}

/**
 * _compute_needed_terms (:86-105): for a move with a company-paid expense the
 * needed terms are one payment-term line balancing the non-term lines, on the
 * expense destination account, due today.
 */
export function computeNeededTerms(values: NeededTermsValues): NeededTermsResult {
  const balance = values.termLines.reduce((total, line) => total + line.balance, 0);
  const amountCurrency = values.termLines.reduce((total, line) => total + line.amountCurrency, 0);
  return {
    term: { moveId: values.moveId, dateMaturity: values.today },
    line: {
      balance: 0 - balance,
      amountCurrency: 0 - amountCurrency,
      name: values.paymentReference ?? '',
      accountId: values.accountId,
    },
  };
}

/**
 * _prepare_product_base_line_for_taxes_computation (:107-113): an expense paid
 * by the employee makes its product base line price-included.
 */
export function prepareProductBaseLineForTaxesComputation(
  baseLine: BaseLineInput,
  paymentMode: string | null,
): BaseLineInput {
  if (paymentMode !== null && paymentMode !== 'company_account') {
    return { ...baseLine, specialMode: 'total_included' };
  }
  return baseLine;
}
