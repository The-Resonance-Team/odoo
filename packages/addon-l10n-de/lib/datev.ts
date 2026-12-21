/**
 * German DATEV and product-account rules.
 *
 * Ported from addons/l10n_de/models/datev.py (Odoo 20): the four-character
 * `l10n_de_datev_code` on account.tax and the German branch of
 * product.template._get_product_accounts. The ORM searches stay with the
 * caller; these functions decide and build the domain.
 */

/** datev.py:5-8: `fields.Char(size=4)` on account.tax.l10n_de_datev_code. */
export const DATEV_CODE_MAX_LENGTH = 4;

export function datevCodeFits(code: string): boolean {
  return code.length <= DATEV_CODE_MAX_LENGTH;
}

export interface DeProductAccountCandidate {
  readonly id: number;
  readonly taxIds: readonly number[];
}

/**
 * datev.py:13-40 `_get_product_accounts` German branch: a fallback search is
 * needed when the product has no explicit property account and either the
 * resolved account is empty or its taxes do not cover the first applicable
 * tax. `taxes` is already company-filtered (`filtered_domain`).
 */
export function needsProductAccountFallback(input: {
  readonly propertyAccountId: number | null;
  readonly resolvedAccount: DeProductAccountCandidate | null;
  readonly taxes: readonly { readonly id: number }[];
}): boolean {
  if (input.propertyAccountId) return false;
  if (!input.resolvedAccount) return true;
  const firstTax = input.taxes[0];
  return (
    input.resolvedAccount.taxIds.length > 0 &&
    firstTax !== undefined &&
    !input.resolvedAccount.taxIds.includes(firstTax.id)
  );
}

/**
 * datev.py:21-27 / :31-37: the search domain for the fallback account, with
 * Odoo's company domain as a caller-provided prefix:
 * `[*(account._check_company_domain(company)), ('internal_group', '=', ...),
 * ('tax_ids', 'in', taxes.ids)]`, ordered by the account model and limited
 * to one row.
 */
export function productAccountSearchDomain(input: {
  readonly companyDomain: readonly unknown[];
  readonly internalGroup: 'income' | 'expense';
  readonly taxIds: readonly number[];
}): readonly unknown[] {
  return [
    ...input.companyDomain,
    ['internal_group', '=', input.internalGroup],
    ['tax_ids', 'in', [...input.taxIds]],
  ];
}

/** The `limit=1` of both fallback searches. */
export const PRODUCT_ACCOUNT_SEARCH_LIMIT = 1;
