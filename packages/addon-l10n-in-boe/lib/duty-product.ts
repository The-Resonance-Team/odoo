// Pure port of the custom duty product values of l10n_in_boe.
// Sources: odoo-old/addons/l10n_in_boe/wizard/l10n_in_boe_wizard.py:265-283
// (Odoo 20 @ 67611077d3ee).

/** The XML id `_get_l10n_in_find_or_create_custom_duty_product` uses. */
export const CUSTOM_DUTY_PRODUCT_XMLID = 'l10n_in_boe.product_custom_duty';

/** The product fields the BOE values read or set. */
export interface BoeDutyProductValues {
  readonly name: string;
  readonly type: 'service';
  readonly purchaseOk: true;
  readonly saleOk: false;
  readonly landedCostOk: true;
  readonly taxesId: readonly number[];
  readonly supplierTaxesId: readonly number[];
}

/**
 * The create values of `_get_l10n_in_find_or_create_custom_duty_product`
 * (l10n_in_boe_wizard.py:268-276): a purchasable, non-sellable landed-cost
 * service with no taxes. The name is the English `_()` source string. The
 * xmlid lookup, the sudo create and the ir.model.data registration
 * (266-267,278-282) are ORM behavior and out of scope.
 */
export function customDutyProductValues(name = 'Custom Duty'): BoeDutyProductValues {
  return {
    name,
    type: 'service',
    purchaseOk: true,
    saleOk: false,
    landedCostOk: true,
    taxesId: [],
    supplierTaxesId: [],
  };
}
