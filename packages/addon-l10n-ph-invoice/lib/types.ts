/**
 * Shared value types of the Philippine discount-privilege port.
 *
 * They are plain data: ORM fields, recordsets and commands stay in the
 * caller (packages/README.md). Names follow the Odoo model where the value is
 * read directly from a field.
 */

/** `l10n_ph.discount.privilege.discount_type` selection. */
export type PrivilegeDiscountType = 'pwd' | 'sc' | 'special';

/** `l10n_ph.discount.privilege.wizard.apply_on` selection. */
export type ApplyOn = 'all' | 'product_category' | 'product';

/** A `l10n_ph.discount.privilege` row as the pure functions read it. */
export interface PrivilegeRef {
  readonly id: number;
  readonly name: string;
  readonly discountType: PrivilegeDiscountType;
  /** A fraction, not a percent: 0.2 is 20%. */
  readonly discountAmount: number;
}

/**
 * An `account.fiscal.position` row. `taxMap` is Odoo's JSON `tax_map`,
 * source tax id to destination tax ids (account/models/partner.py:106-118).
 */
export interface FiscalPositionRef {
  readonly id: number;
  readonly taxMap: ReadonlyMap<number, readonly number[]>;
}
