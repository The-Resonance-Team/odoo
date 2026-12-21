/**
 * Pure sales-return account decisions of l10n_tr. Odoo keeps sales and sales
 * returns on separate accounts: the journal (and product template) carry a
 * default return account, resolved from the chart as account `tr610`.
 * Source: odoo-old/addons/l10n_tr/models/{account_journal,account_move_line,product}.py.
 */

export interface TrJournalReturnAccountInput {
  /** The stored l10n_tr_default_sales_return_account_id, if any. */
  readonly currentReturnAccountId: bigint | null;
  /** journal.company_id.country_code. */
  readonly countryCode: string | null;
  /** Journal type: 'sale', 'purchase', 'cash', ... */
  readonly journalType: string;
  /** ChartTemplate.ref('tr610', raise_if_not_found=False): null when absent. */
  readonly returnAccountId: bigint | null;
}

/**
 * _compute_l10n_tr_default_sales_return_account_id
 * (account_journal.py:15-26): an already-set account is kept; otherwise a
 * Turkish sales journal takes the chart's tr610 and any other journal gets
 * False (null).
 */
export function journalReturnAccount(input: TrJournalReturnAccountInput): bigint | null {
  if (input.currentReturnAccountId) return input.currentReturnAccountId;
  if (input.countryCode === 'TR' && input.journalType === 'sale') return input.returnAccountId;
  return null;
}

export interface TrRefundLineAccountInput {
  /** line.company_id.country_code. */
  readonly companyCountryCode: string | null;
  /** line.move_id.move_type. */
  readonly moveType: string;
  /** line.display_type. */
  readonly displayType: string;
  /** product.l10n_tr_default_sales_return_account_id for the line company. */
  readonly productReturnAccountId: bigint | null;
  /** line.move_id.journal_id.l10n_tr_default_sales_return_account_id. */
  readonly journalReturnAccountId: bigint | null;
}

/**
 * The l10n_tr override of _compute_account_id (account_move_line.py:7-18):
 * only a Turkish customer refund product line is overridden, preferring the
 * product's return account over the journal's. Null means "keep the account
 * the standard compute chose".
 */
export function refundLineAccountOverride(input: TrRefundLineAccountInput): bigint | null {
  if (input.companyCountryCode !== 'TR') return null;
  if (input.moveType !== 'out_refund' || input.displayType !== 'product') return null;
  return input.productReturnAccountId ?? input.journalReturnAccountId ?? null;
}

export interface TrCopiedLineInput {
  /** line.env.context; _reverse_moves always sets move_reverse_cancel. */
  readonly context: { readonly move_reverse_cancel?: boolean };
  readonly companyCountryCode: string | null;
  /** line.move_id.move_type of the copied (original) line. */
  readonly moveType: string;
  readonly displayType: string;
  readonly journalReturnAccountId: bigint | null;
}

/**
 * The l10n_tr override of copy_data (account_move_line.py:20-36): a copied
 * account is never recomputed, so when reversing a Turkish customer invoice
 * (move_reverse_cancel explicitly false) the copied product line gets the
 * journal return account. Duplicates and cancelling reversals are skipped,
 * and a missing journal account leaves the copied value untouched.
 */
export function copiedLineReturnAccount(input: TrCopiedLineInput): bigint | null {
  if (!('move_reverse_cancel' in input.context) || input.context.move_reverse_cancel) return null;
  if (input.companyCountryCode !== 'TR') return null;
  if (input.moveType !== 'out_invoice' || input.displayType !== 'product') return null;
  return input.journalReturnAccountId ?? null;
}

export interface TrProductCreateInput {
  /** product.company_id.country_code. */
  readonly companyCountryCode: string | null;
  /** ChartTemplate.ref('tr610', raise_if_not_found=False): null when absent. */
  readonly returnAccountId: bigint | null;
}

/**
 * ProductTemplate.create (product.py:12-22): a product of a Turkish company
 * gets the chart's tr610 as its company-dependent sales return account; for
 * another country the field keeps its default.
 */
export function productSalesReturnAccount(input: TrProductCreateInput): bigint | null {
  return input.companyCountryCode === 'TR' ? input.returnAccountId : null;
}
