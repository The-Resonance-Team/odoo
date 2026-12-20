import { AT_TAGS, type AtTagBundleRow } from './bundle';
import { AtLoadError } from './errors';

/**
 * Account-tag plans of l10n_at's two tag writers, as data.
 *
 * Both plans name account.account tags by their bare l10n_at xmlid; a caller
 * resolves them against the tag bundle. Odoo builds recordsets and assigns or
 * appends Command.link entries; this port returns ordered xmlid lists instead,
 * so recordset ordering is not reproduced.
 */

/** One x2many command of the plan: Odoo only links here. */
export interface AtTagLink {
  readonly operation: 'link';
  readonly xmlid: string;
}

/**
 * Tags of a new liquidity (bank/cash) account's account_vals.
 * account_journal.py:15-20 appends links to ABIV and external_code_2300 when
 * the company's fiscal country is AT; any other country changes nothing.
 */
export function atLiquidityAccountTagPlan(
  fiscalCountryCode: string | null,
  tags: readonly AtTagBundleRow[] = AT_TAGS,
): readonly AtTagLink[] {
  if (fiscalCountryCode !== 'AT') return [];
  const links: readonly AtTagLink[] = [
    { operation: 'link', xmlid: 'account_tag_l10n_at_ABIV' },
    { operation: 'link', xmlid: 'account_tag_external_code_2300' },
  ];
  for (const link of links) assertTag(tags, link.xmlid, 'liquidity account');
  return links;
}

export interface AtUtilityBankTagPlan {
  /** account_journal_suspense_account_id.tag_ids (template_at.py:44-45). */
  readonly suspenseAccountTags: readonly string[];
  /** transfer_account_id.tag_ids (template_at.py:46). */
  readonly transferAccountTags: readonly string[];
}

/**
 * Tag assignment for the utility bank and transfer accounts of the Austrian
 * chart. template_at.py:41-46 replaces the tag set (assignment, not link) and
 * only for template code 'at'; any other template returns null.
 */
export function atUtilityBankAccountTagPlan(
  templateCode: string,
  tags: readonly AtTagBundleRow[] = AT_TAGS,
): AtUtilityBankTagPlan | null {
  if (templateCode !== 'at') return null;
  const plan: AtUtilityBankTagPlan = {
    suspenseAccountTags: ['account_tag_external_code_2300', 'account_tag_l10n_at_ABIV'],
    transferAccountTags: ['account_tag_external_code_2885', 'account_tag_l10n_at_ABIV'],
  };
  for (const xmlid of [...plan.suspenseAccountTags, ...plan.transferAccountTags]) {
    assertTag(tags, xmlid, 'utility bank account');
  }
  return plan;
}

function assertTag(tags: readonly AtTagBundleRow[], xmlid: string, where: string): void {
  if (!tags.some((tag) => tag.xmlid === xmlid)) {
    throw new AtLoadError(
      'unknown_tag_reference',
      `unknown_tag_reference: ${where} -> account.account.tag ${xmlid}`,
    );
  }
}
