// Pure port of the sale_mrp customer portal extension.
// Source: odoo-old/addons/sale_mrp/controllers/portal.py:6-18.
// The controller and the rendered values stay in the caller.

export interface PortalSaleOrderValues {
  readonly mrpProductionIds: readonly bigint[];
  readonly hasInfoCards: boolean;
}

/**
 * _sale_order_get_page_view_values: the manufacturing orders of the order are
 * exposed to the portal, and the info cards are shown when the sale order
 * already had some or the order has manufacturing orders.
 */
export function computePortalSaleOrderValues(input: {
  readonly hasInfoCards: boolean;
  readonly mrpProductionIds: readonly bigint[];
}): PortalSaleOrderValues {
  return {
    mrpProductionIds: input.mrpProductionIds,
    hasInfoCards: input.hasInfoCards || input.mrpProductionIds.length > 0,
  };
}
