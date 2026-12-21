import { AT_TAGS, type AtTagBundleRow } from './bundle';

/** One tag swap on every account carrying the old tag. */
export interface AtTagReplacement {
  readonly unlinkXmlid: string;
  readonly linkXmlid: string;
}

/**
 * The 3.2 post-migration tag swap (migrations/3.2/post-migrate.py:8-19):
 * tag PCVIII is no longer referenced by the balance sheet, so accounts
 * carrying it get PCVIII3 instead (unlink PCVIII, link PCVIII3).
 *
 * Odoo resolves both xmlids with raise_if_not_found=False and does nothing
 * when either is missing, so the plan is null in that case. The write itself
 * is ORM work and is not ported.
 */
export function pcviiiReplacementPlan(
  tags: readonly AtTagBundleRow[] = AT_TAGS,
): AtTagReplacement | null {
  const xmlids = new Set(tags.map((tag) => tag.xmlid));
  const unlinkXmlid = 'account_tag_l10n_at_PCVIII';
  const linkXmlid = 'account_tag_l10n_at_PCVIII3';
  if (!xmlids.has(unlinkXmlid) || !xmlids.has(linkXmlid)) return null;
  return { unlinkXmlid, linkXmlid };
}
