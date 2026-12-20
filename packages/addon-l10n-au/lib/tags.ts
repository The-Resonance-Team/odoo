import { AU_ACCOUNT_TAGS, type AuAccountTagBundleRow } from './bundle';

/**
 * The AU account tags as data: the DGST account tag from
 * l10n_au/data/account.account.tag.csv (applicability 'accounts') and the
 * Service / Tax Withheld tax tags from
 * l10n_au/data/account_tax_template_data.xml (applicability 'taxes').
 */

/** Bare xmlid of the DGST account tag (the Odoo reference is l10n_au. + this id). */
export const AU_DGST_TAG_XMLID = 'account_tag_dgst';

/** One account tag row by its bare xmlid, or undefined. */
export function auAccountTagByXmlid(
  xmlid: string,
  tags: readonly AuAccountTagBundleRow[] = AU_ACCOUNT_TAGS,
): AuAccountTagBundleRow | undefined {
  return tags.find((tag) => tag.xmlid === xmlid);
}

/** The tag xmlids of one applicability ('accounts' or 'taxes'), in bundle order. */
export function auAccountTagXmlids(
  applicability: string,
  tags: readonly AuAccountTagBundleRow[] = AU_ACCOUNT_TAGS,
): readonly string[] {
  return tags.filter((tag) => tag.applicability === applicability).map((tag) => tag.xmlid);
}
