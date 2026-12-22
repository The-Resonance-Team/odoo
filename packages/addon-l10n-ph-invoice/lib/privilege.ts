import type { PrivilegeDiscountType } from './types';

/**
 * `l10n_ph.discount.privilege` master-data behavior.
 *
 * Source: l10n_ph_invoice/models/l10n_ph_discount_privilege.py:63-83 and
 * l10n_ph_invoice/models/template_ph.py:11-33.
 */

/**
 * `_check_discount_amount` (:63-71): the amount is a fraction greater than 0
 * and at most 100%. Odoo raises ValidationError; the port returns the message
 * and the caller raises it, like the addon-account checks.
 */
export function checkDiscountAmount(discountAmount: number): string | null {
  if (!(discountAmount > 0 && discountAmount <= 1.0)) {
    return 'Discount Amount must be greater than 0 and at most 100%.';
  }
  return null;
}

/**
 * Label of the privilege on the BIR invoice (account_move.py:73-78): SC and
 * PWD have short labels, every other type uses the privilege name.
 */
export function privilegeLabel(privilege: {
  readonly discountType: string;
  readonly name: string;
}): string {
  const labels: Readonly<Record<string, string>> = { sc: 'SC', pwd: 'PWD' };
  return labels[privilege.discountType] ?? privilege.name;
}

/** One `l10n_ph.discount.privilege` row of the PH chart template. */
export interface PhDiscountPrivilegeTemplate {
  readonly name: string;
  readonly discountType: PrivilegeDiscountType;
  readonly discountAmount: number;
  /** `fiscal_position_id` xmlid, null when unset. */
  readonly fiscalPositionRef: string | null;
  /** `account_id` xmlid. */
  readonly accountRef: string;
}

/**
 * `_get_ph_discount_privileges` (template_ph.py:11-33): the three privileges
 * loaded with the PH chart. The chart-template loader itself is out of scope.
 */
export const PH_DISCOUNT_PRIVILEGE_TEMPLATES: Readonly<
  Record<string, PhDiscountPrivilegeTemplate>
> = {
  l10n_ph_discount_privilege_sc_20_vat_incl: {
    name: '20% Senior Citizen Discount',
    discountType: 'sc',
    discountAmount: 0.2,
    fiscalPositionRef: 'l10n_ph_fiscal_position_discount_privileges',
    accountRef: 'l10n_ph_account_401021',
  },
  l10n_ph_discount_privilege_pwd_20_vat_incl: {
    name: '20% PWD Discount',
    discountType: 'pwd',
    discountAmount: 0.2,
    fiscalPositionRef: 'l10n_ph_fiscal_position_discount_privileges',
    accountRef: 'l10n_ph_account_401022',
  },
  l10n_ph_discount_privilege_sc_5: {
    name: '5% Senior Citizen Discount',
    discountType: 'special',
    discountAmount: 0.05,
    fiscalPositionRef: null,
    accountRef: 'l10n_ph_account_401021',
  },
};
