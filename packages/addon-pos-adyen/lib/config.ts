// Odoo 20 source:
// - odoo-old/addons/pos_adyen/models/pos_config.py
// - odoo-old/addons/pos_adyen/models/res_config_settings.py
// - odoo-old/addons/pos_adyen/static/src/app/utils/payment/payment_adyen.js (_adyenGetSaleId)

export interface AdyenTipConfigInput {
  readonly adyenAskCustomerForTip: boolean;
  readonly ifaceTipProduct: boolean;
  readonly tipProductId: number | string | null | undefined;
}

/**
 * _check_adyen_ask_customer_for_tip: if Adyen tipping is enabled, POS must
 * have tip product enabled and configured.
 */
export function checkAdyenAskCustomerForTip(config: AdyenTipConfigInput): boolean {
  if (!config.adyenAskCustomerForTip) return true;
  return !!config.tipProductId && !!config.ifaceTipProduct;
}

/**
 * _compute_pos_adyen_ask_customer_for_tip (res.config.settings):
 * when iface_tipproduct is on, mirror pos config value; otherwise False.
 */
export function computePosAdyenAskCustomerForTip(input: {
  readonly posIfaceTipProduct: boolean;
  readonly posConfigAdyenAskCustomerForTip: boolean;
}): boolean {
  if (input.posIfaceTipProduct) return input.posConfigAdyenAskCustomerForTip;
  return false;
}

/** JS _adyenGetSaleId(config): "<name> (ID: <id>)" */
export function getAdyenSaleId(config: {
  readonly name: string;
  readonly id: number | string;
}): string {
  return `${config.name} (ID: ${config.id})`;
}
