/**
 * The two chart hooks the Dutch localization adds.
 *
 * Sources:
 *   odoo-old/addons/l10n_nl/models/account_journal.py:9-20
 *     _prepare_liquidity_account_vals: new liquidity accounts get account tag
 *     25 so they appear in the Dutch financial reports.
 *   odoo-old/addons/l10n_nl/models/account_chart_template.py:9-14
 *     _post_load_data: after loading template 'nl', the cash tag is also put
 *     on the company suspense and transfer accounts.
 *
 * Both hooks are pure value transformations here: the caller loads the tag
 * and writes the returned commands/fields.
 */

/** The chart template code of the Dutch localization. */
export const NL_CHART_TEMPLATE_CODE = 'nl';

/** The account tag the hooks attach (l10n_nl.account_tag_25, "Cash at bank and in hand"). */
export const NL_CASH_TAG_XMLID = 'l10n_nl.account_tag_25';

/** One Odoo (4, id) link command. */
export type NlAccountTagCommand = readonly [4, number | bigint];

/** The company fields that receive the cash tag in _post_load_data. */
export type NlCashTagCompanyField = 'account_journal_suspense_account_id' | 'transfer_account_id';

export interface NlLiquidityAccountValsInput<T extends Record<string, unknown>> {
  /** The company's fiscal country code, or null when unset. */
  readonly fiscalCountryCode: string | null;
  /** The values computed by the base _prepare_liquidity_account_vals. */
  readonly accountVals: T;
  /** The id of l10n_nl.account_tag_25. */
  readonly cashTagId: number | bigint;
}

/**
 * _prepare_liquidity_account_vals (account_journal.py:9-20): for a Dutch
 * fiscal country, append the (4, tag) command to tag_ids (creating the list
 * when absent); otherwise return the values unchanged.
 */
export function nlLiquidityAccountVals<T extends Record<string, unknown>>(
  input: NlLiquidityAccountValsInput<T>,
): T & { readonly tag_ids?: readonly NlAccountTagCommand[] } {
  if (input.fiscalCountryCode !== 'NL') return input.accountVals;
  const existing =
    (input.accountVals['tag_ids'] as readonly NlAccountTagCommand[] | undefined) ?? [];
  return {
    ...input.accountVals,
    tag_ids: [...existing, [4, input.cashTagId] as const],
  };
}

/**
 * _post_load_data (account_chart_template.py:9-14): after loading template
 * 'nl' with the cash tag found, the tag goes on both company accounts. An
 * empty list means nothing to do (another template, or the tag is missing).
 */
export function nlPostLoadCashTagFields(
  templateCode: string,
  cashTagId: number | bigint | null,
): readonly NlCashTagCompanyField[] {
  if (templateCode !== NL_CHART_TEMPLATE_CODE || cashTagId === null) return [];
  return ['account_journal_suspense_account_id', 'transfer_account_id'];
}
