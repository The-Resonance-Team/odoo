/**
 * EU OSS account mapping, ported from Odoo 20 `l10n_eu_oss`.
 *
 * Odoo: `EU_ACCOUNT_MAP` in `odoo-old/addons/l10n_eu_oss/models/eu_account_map.py:12-15`.
 * It answers: which existing account should be used for VAT Payable OSS?
 */

/** Chart template -> existing account code reused for VAT Payable OSS. */
export const EU_ACCOUNT_MAP: Readonly<Record<string, string>> = {
  de_skr03: '1767',
  de_skr04: '3817',
};

/**
 * The account code EU_ACCOUNT_MAP proposes for a chart template, if any.
 * Source: `res_company.py:167-176`.
 */
export function ossAccountCode(chartTemplate: string | null | undefined): string | undefined {
  return chartTemplate ? EU_ACCOUNT_MAP[chartTemplate] : undefined;
}

/**
 * Xml id of the company's OSS tax account:
 * `l10n_eu_oss.oss_tax_account_company_<company id>`.
 * Source: `res_company.py:162` and `:192-198`.
 */
export function ossTaxAccountXmlId(companyId: number): string {
  return `l10n_eu_oss.oss_tax_account_company_${companyId}`;
}

/**
 * Name of a created OSS account: source account name plus " OSS".
 * Source: `res_company.py:186`.
 */
export function ossAccountName(salesTaxAccountName: string): string {
  return `${salesTaxAccountName} OSS`;
}

export interface OssAccountValuesInput {
  readonly salesTaxAccountName: string;
  /** Code from `_search_new_account_code` (account module); not ported. */
  readonly code: string;
  readonly accountType: string;
  readonly companyId: number;
  /** Tags of the source sales tax account. */
  readonly tagIds: readonly number[];
}

/** The `account.account.create` values of the OSS account fallback. */
export interface OssAccountValues {
  readonly name: string;
  readonly code: string;
  readonly accountType: string;
  /** Odoo `company_ids: [Command.link(company_id)]`. */
  readonly companyIds: readonly number[];
  /** Odoo `tag_ids: [(4, tag.id, 0), ...]`, represented as linked ids. */
  readonly tagIds: readonly number[];
}

/**
 * Values of `_create_oss_account`'s fallback branch, when no EU_ACCOUNT_MAP
 * account exists. The caller still resolves the code and the source tax
 * account (ORM).
 * Source: `res_company.py:177-191`.
 */
export function ossAccountValues(input: OssAccountValuesInput): OssAccountValues {
  return {
    name: ossAccountName(input.salesTaxAccountName),
    code: input.code,
    accountType: input.accountType,
    companyIds: [input.companyId],
    tagIds: [...input.tagIds],
  };
}
