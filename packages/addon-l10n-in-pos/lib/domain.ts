/**
 * Odoo domain values used by the POS data loaders and the missing-HSN searches.
 *
 * A list domain in Odoo is a flat list of `(field, operator, value)` leaves
 * evaluated left to right with an implicit `&`. `Domain.AND` normalizes that
 * to an explicit prefix (`&` before the two operands); both forms evaluate
 * identically, so this port keeps the flat list.
 */

/** One Odoo domain leaf: `(field, operator, value)`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** A flat Odoo list domain (implicit `&` between leaves). */
export type Domain = readonly DomainLeaf[];

/**
 * `Domain.AND`: the conjunction of the given domains, in order.
 *
 * Source: odoo/fields.py `Domain.AND`, used by
 * l10n_in_pos/models/pos_bill.py:13. The explicit `&` prefix is not
 * materialized; the flat concatenation is the same domain.
 */
export function andDomains(...domains: readonly Domain[]): Domain {
  return domains.flat();
}
