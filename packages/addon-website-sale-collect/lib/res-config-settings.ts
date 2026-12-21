// res.config.settings Click & Collect action
// (website_sale_collect/models/res_config_settings.py).

/** The window action returned by `action_view_in_store_delivery_methods`
 * (res_config_settings.py:9-26). */
export interface InStoreDeliveryMethodsAction {
  type: 'ir.actions.act_window';
  res_model: 'delivery.carrier';
  view_mode: string;
  res_id?: number;
  name?: string;
  context?: string;
}

/**
 * `action_view_in_store_delivery_methods` (res_config_settings.py:9-26):
 * opens the single in-store method in a form, or the filtered list when there
 * are none or several. The search is the caller's.
 */
export function inStoreDeliveryMethodsAction(
  count: number,
  firstId: number,
): InStoreDeliveryMethodsAction {
  if (count === 1) {
    return {
      type: 'ir.actions.act_window',
      res_model: 'delivery.carrier',
      view_mode: 'form',
      res_id: firstId,
    };
  }
  return {
    type: 'ir.actions.act_window',
    name: 'Delivery Methods',
    res_model: 'delivery.carrier',
    view_mode: 'list,form',
    context: '{"search_default_delivery_type": "in_store"}',
  };
}
