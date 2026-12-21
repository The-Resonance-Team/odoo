/**
 * Pure reconcile-model defaults of l10n_lu models/template_lu.py.
 */

/** One account.reconcile.model.line value from a Command.create (template_lu.py:51-58). */
export interface LuReconcileLineDefaults {
  readonly account_id: string;
  readonly amount_type: string;
  readonly amount_string: string;
  readonly label: string;
}

/** One account.reconcile.model value (template_lu.py:49-59). */
export interface LuReconcileModelDefaults {
  readonly name: string;
  readonly line_ids: readonly LuReconcileLineDefaults[];
}

/**
 * _get_lu_reconcile_model's cash_discount_template (template_lu.py:46-60).
 * Odoo wraps line_ids entries in Command.create; the pure form is the values.
 */
export const LU_CASH_DISCOUNT_RECONCILE_MODEL: LuReconcileModelDefaults = {
  name: 'Cash Discount',
  line_ids: [
    {
      account_id: 'lu_2020_account_65562',
      amount_type: 'percentage',
      amount_string: '100',
      label: 'Cash Discount',
    },
  ],
};

/** The subset of account.account the bank-fees search reads. */
export interface LuRecoAccount {
  /** Stored code, after chart-template code_digits padding (luAccountCode). */
  readonly code: string;
  readonly accountType: string;
  /** The name in the current language, as Odoo searches a translated field. */
  readonly name: string;
}

/**
 * The exact domain of _get_bank_fees_reco_account (template_lu.py:65-69):
 * [('code', '=', '613330'), ('account_type', '=', 'expense'),
 *  ('name', '=', 'Bank account charges and bank commissions (included custody fees on securities)')]
 */
export const LU_BANK_FEES_RECO_CRITERIA = {
  code: '613330',
  accountType: 'expense',
  name: 'Bank account charges and bank commissions (included custody fees on securities)',
} as const;

export function matchesLuBankFeesRecoAccount(account: LuRecoAccount): boolean {
  return (
    account.code === LU_BANK_FEES_RECO_CRITERIA.code &&
    account.accountType === LU_BANK_FEES_RECO_CRITERIA.accountType &&
    account.name === LU_BANK_FEES_RECO_CRITERIA.name
  );
}

/**
 * _get_bank_fees_reco_account's LU branch (template_lu.py:62-70): the first
 * matching account of the search, or null so the caller falls back to
 * super(). Odoo's search order is the model's; the caller supplies the rows
 * in that order. Codes are stored codes: lu_2011_account_61333 has raw code
 * '61333', stored as '613330' under the 6-digit chart, so it matches.
 */
export function luBankFeesRecoAccount(accounts: readonly LuRecoAccount[]): LuRecoAccount | null {
  return accounts.find(matchesLuBankFeesRecoAccount) ?? null;
}
