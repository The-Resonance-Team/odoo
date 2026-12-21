/**
 * Pakistan country identity used by the l10n_pk ports.
 *
 * `base.pk` is the xmlid l10n_pk's chart template and its country record
 * reference; `PK` is the ISO code the account.journal and partner code
 * compare against.
 */

/** Odoo xmlid of the Pakistan country record. */
export const PK_COUNTRY_XMLID = 'base.pk';

/** ISO 3166-1 alpha-2 code of Pakistan. */
export const PK_COUNTRY_CODE = 'PK';

/**
 * Tax-ID label of the Pakistan country record.
 *
 * l10n_pk/data/res_country_data.xml:4-6 writes `vat_label` "Business
 * Identification" on `base.pk`; the l10n_pk identifier test asserts it
 * (tests/test_l10n_pk_identifiers.py:17).
 */
export const PK_VAT_LABEL = 'Business Identification';

/** Whether a country code is Pakistan (the exact `== 'PK'` checks of l10n_pk). */
export function isPkCountry(countryCode: string | null | undefined): boolean {
  return countryCode === PK_COUNTRY_CODE;
}
