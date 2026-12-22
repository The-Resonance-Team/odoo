/**
 * `account.move` sale-document decisions of the discount-privilege addon.
 *
 * Source: l10n_ph_invoice/models/account_move.py:8-20 and
 * odoo-old/addons/account/models/account_move.py:7398-7401.
 */

/** `account.move.get_sale_types(include_receipts=False)`. */
export const SALE_DOCUMENT_TYPES = ['out_invoice', 'out_refund'] as const;

/** `is_sale_document()` without receipts (account_move.py:7398-7401). */
export function isSaleDocument(moveType: string): boolean {
  return (SALE_DOCUMENT_TYPES as readonly string[]).includes(moveType);
}

export interface DiscountPrivilegeLine {
  readonly displayType: string;
  /** `l10n_ph_discount_privilege_id`; null or false when empty. */
  readonly privilegeId: number | null | false;
}

export interface HasDiscountPrivilegeInput {
  readonly moveType: string;
  readonly lines: readonly DiscountPrivilegeLine[];
}

/**
 * `_compute_l10n_ph_has_discount_privilege` (account_move.py:13-20): true on a
 * sale document with at least one product line carrying a privilege.
 */
export function hasDiscountPrivilege(input: HasDiscountPrivilegeInput): boolean {
  return (
    isSaleDocument(input.moveType) &&
    input.lines.some((line) => line.displayType === 'product' && Boolean(line.privilegeId))
  );
}
