// Pure ports of the hr.expense payment computes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _compute_payment_method_line_id            :826-829
//   _compute_selectable_payment_method_line_ids :831-856
//   _compute_journal_id                        :998-1006
//   _get_default_journal                       :2317-2330
// The payment method search, the company hierarchy and the journal records
// are inputs; the ORM stays in the caller.

export interface SelectablePaymentMethodLineValues {
  /** `company_id.company_expense_allowed_payment_method_line_ids`. */
  readonly companyAllowedIds: readonly bigint[];
  /** The search result when the company allows none (outbound, active journal, manual/check printing). */
  readonly searchedIds: readonly bigint[];
}

/**
 * _compute_selectable_payment_method_line_ids (:831-856): the company's
 * allowed lines when it has any, else the searched ones.
 */
export function computeSelectablePaymentMethodLineIds(
  values: SelectablePaymentMethodLineValues,
): bigint[] {
  return values.companyAllowedIds.length > 0
    ? [...values.companyAllowedIds]
    : [...values.searchedIds];
}

/** _compute_payment_method_line_id (:826-829): the first selectable line. */
export function computePaymentMethodLineId(selectableIds: readonly bigint[]): bigint | null {
  return selectableIds[0] ?? null;
}

export interface DefaultJournalValues {
  /** `company_id.expense_journal_id`. */
  readonly companyExpenseJournalId: bigint | null;
  /** `company_id.parent_ids[::-1].expense_journal_id[:1]`, closest parent first. */
  readonly closestParentExpenseJournalId: bigint | null;
  /** The purchase journal search result of the company. */
  readonly searchedPurchaseJournalId: bigint | null;
}

/**
 * _get_default_journal (:2317-2330): the company's expense journal, else the
 * closest parent company's, else the first purchase journal of the company.
 */
export function getDefaultJournalId(values: DefaultJournalValues): bigint | null {
  return (
    values.companyExpenseJournalId ??
    values.closestParentExpenseJournalId ??
    values.searchedPurchaseJournalId
  );
}

export interface JournalIdValues {
  readonly paymentMode: string | null;
  /** `payment_method_line_id.journal_id`. */
  readonly paymentMethodLineJournalId: bigint | null;
  /** _get_default_journal() for an employee-paid expense. */
  readonly defaultJournalId: bigint | null;
}

/**
 * _compute_journal_id (:998-1006): the payment method's journal for a company
 * card, the default journal for an employee expense, none otherwise.
 */
export function computeJournalId(values: JournalIdValues): bigint | null {
  if (values.paymentMode === 'company_account') return values.paymentMethodLineJournalId;
  if (values.paymentMode === 'own_account') return values.defaultJournalId;
  return null;
}
