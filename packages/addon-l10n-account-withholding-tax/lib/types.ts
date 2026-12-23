/**
 * Shared value types of the l10n_account_withholding_tax port.
 *
 * Odoo works on recordsets and ORM domains; these modules work on plain values
 * and on the same domains in prefix notation (`odoo.fields.Domain`).
 */

/** `account.tax.type_tax_use`; Odoo also has 'none', which no branch here special-cases. */
export type TaxUse = 'sale' | 'purchase' | 'none';

/** The `withhold` selection of `account.payment` and `account.payment.register`. */
export type WithholdMode = 'withhold_pay' | 'withhold' | 'payment';

/** `account.payment.payment_type`. */
export type PaymentType = 'inbound' | 'outbound';

/** The `placeholder_type` selection of `account.withholding.line`. */
export type PlaceholderType = 'given_by_sequence' | 'given_by_name' | 'not_defined';

/** One leaf of an Odoo domain: `(field, operator, value)`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain in prefix (Polish) notation, as `odoo.fields.Domain` builds it. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

/** `res.company` ancestry: company id -> parent company id, null at the root (Odoo `parent_path`). */
export interface CompanyHierarchy {
  readonly parentById: ReadonlyMap<number, number | null>;
}
