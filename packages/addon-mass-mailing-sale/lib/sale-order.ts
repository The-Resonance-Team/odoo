// Pure port of Odoo 20 mass_mailing_sale sale.order extension
// (`models/sale_order.py`): `_mailing_enabled` and `_mailing_get_default_domain`.

import { SALE_ORDER_MAILING_DEFAULT_DOMAIN, SALE_ORDER_MAILING_ENABLED } from './fields';

/** `sale.order._mailing_enabled` (sale_order.py:7). */
export function isSaleOrderMailingEnabled(): boolean {
  return SALE_ORDER_MAILING_ENABLED;
}

/** `sale.order._mailing_get_default_domain` (sale_order.py:8-9). */
export function getSaleOrderMailingDefaultDomain(): readonly unknown[] {
  return SALE_ORDER_MAILING_DEFAULT_DOMAIN;
}

/** Alias matching the Odoo method name. */
export function mailingGetDefaultDomain(): readonly unknown[] {
  return SALE_ORDER_MAILING_DEFAULT_DOMAIN;
}
