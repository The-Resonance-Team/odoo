/**
 * Shared value types of the l10n_ar_withholding port.
 *
 * Odoo works on recordsets and ORM domains; these modules work on plain
 * values and on the same domains in prefix notation (`odoo.fields.Domain`).
 */

/** The `l10n_ar_withholding_tax_type` selection (account_tax.py:11-20). */
export type WithholdingTaxType = 'earnings' | 'earnings_scale' | 'iibb_untaxed' | 'iibb_total';

/** `account.tax.type_tax_use`; Odoo also has 'none', which no branch here special-cases. */
export type TaxUse = 'purchase' | 'sale' | 'none';

/** One leaf of an Odoo domain: `(field, operator, value)`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain in prefix (Polish) notation, as `odoo.fields.Domain` builds it. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];
