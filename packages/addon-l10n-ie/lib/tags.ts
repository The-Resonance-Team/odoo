import { IE_ACCOUNT_TAGS, type IeAccountTagBundleRow } from './bundle';

/**
 * Odoo xmlid of the "Cash at bank and in hand" account tag, stored bare in
 * this bundle (the Odoo reference is `l10n_ie.` + this id).
 *
 * Source: l10n_ie/data/account.account.tag.csv.
 */
export const IE_CASH_BANK_HAND_TAG_XMLID = 'l10n_ie_account_tag_cash_bank_hand';

/**
 * CompanyAccount fields the IE post-load hook tags with
 * IE_CASH_BANK_HAND_TAG_XMLID.
 *
 * Source: l10n_ie/models/account_chart_template.py:11-12
 * (account_journal_suspense_account_id and transfer_account_id).
 */
export type IeCashTagTarget = 'accountJournalSuspenseAccountId' | 'transferAccountId';

/** One account tag row by its bare xmlid, or undefined. */
export function ieAccountTagByXmlid(
  xmlid: string,
  tags: readonly IeAccountTagBundleRow[] = IE_ACCOUNT_TAGS,
): IeAccountTagBundleRow | undefined {
  return tags.find((tag) => tag.xmlid === xmlid);
}

/**
 * `_prepare_liquidity_account_vals` (l10n_ie/models/account_journal.py:8-20)
 * adds the cash-at-bank-and-hand tag to a new liquidity account when the
 * company's fiscal country is Ireland, so the account lands in the Irish
 * balance-sheet and P&L tag reports. Returns the tag xmlids to link; the
 * caller appends them to `tag_ids` (`Command.link`).
 */
export function liquidityAccountTagXmlids(
  fiscalCountryCode: string | null | undefined,
): readonly string[] {
  // Odoo compares company.account_fiscal_country_id.code == 'IE' exactly.
  return fiscalCountryCode === 'IE' ? [IE_CASH_BANK_HAND_TAG_XMLID] : [];
}

/**
 * `_post_load_data` (l10n_ie/models/account_chart_template.py:7-12) runs
 * after the IE chart is loaded and adds the same cash tag to the company's
 * journal suspense and transfer accounts. Returns the CompanyAccount fields
 * to tag; the caller resolves each account and links the tag (only when the
 * tag exists, which Odoo checks with raise_if_not_found=False).
 */
export function postLoadCashTagTargets(
  templateCode: string | null | undefined,
): readonly IeCashTagTarget[] {
  // Odoo compares the chart template code to the lowercase 'ie'.
  return templateCode === 'ie' ? ['accountJournalSuspenseAccountId', 'transferAccountId'] : [];
}
