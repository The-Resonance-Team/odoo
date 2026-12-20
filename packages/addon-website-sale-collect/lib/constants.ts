// Constants of website_sale_collect (Odoo 20 @ 67611077d3ee).

/** Default payment method codes of a Pay on site provider (const.py:4). */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['pay_on_site']);

/** Days looked ahead for opening hours and exceptional closing dates (const.py:7). */
export const OPENING_HOURS_LOOKUP_DAYS = 60;

/** Delivery type of a pick-up-in-store carrier (delivery_carrier.py:14-16). */
export const IN_STORE_DELIVERY_TYPE = 'in_store';

/** Code of the custom payment provider that supports Pay on site (payment_provider.py:12). */
export const ON_SITE_PROVIDER_CODE = 'custom';

/** Custom mode of a Pay on site provider (payment_provider.py:12). */
export const ON_SITE_CUSTOM_MODE = 'on_site';

/** Session key of a Click & Collect selection made before the cart existed (website.py:6). */
export const CLICK_AND_COLLECT_SESSION_CACHE_KEY = 'website_sale_collect_pending_selection';
