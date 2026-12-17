// action_confirm (odoo-old/addons/sale_crm/models/sale_order.py:14-18): the
// confirmation runs without the default_tag_ids context, then updates the
// linked opportunity's revenue.

/**
 * The context filter of action_confirm: every key except default_tag_ids is
 * kept, in order. The revenue update itself is computeRevenueUpdate in
 * lib/crm-lead.ts.
 */
export function getSaleOrderConfirmContext(
  context: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const { default_tag_ids: _defaultTagIds, ...rest } = context;
  return rest;
}
