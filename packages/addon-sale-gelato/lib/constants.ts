// Field lists, selection maps, defaults and constant data of the Odoo 20
// `sale_gelato` addon. Source: odoo-old/addons/sale_gelato at commit 67611077d3ee.

/** `COUNTRIES_WITHOUT_ZIPCODE` (const.py:3-70): countries whose address needs no zip. */
export const COUNTRIES_WITHOUT_ZIPCODE: readonly string[] = [
  'AO',
  'AG',
  'AW',
  'BS',
  'BZ',
  'BJ',
  'BW',
  'BF',
  'BI',
  'CM',
  'CF',
  'KM',
  'CG',
  'CD',
  'CK',
  'CI',
  'DJ',
  'DM',
  'GQ',
  'ER',
  'FJ',
  'TF',
  'GM',
  'GH',
  'GD',
  'GN',
  'GY',
  'HK',
  'IE',
  'JM',
  'KE',
  'KI',
  'MO',
  'MW',
  'ML',
  'MR',
  'MU',
  'MS',
  'NR',
  'AN',
  'NU',
  'KP',
  'PA',
  'QA',
  'RW',
  'KN',
  'LC',
  'ST',
  'SC',
  'SL',
  'SB',
  'SO',
  'ZA',
  'SR',
  'SY',
  'TZ',
  'TL',
  'TK',
  'TO',
  'TT',
  'TV',
  'UG',
  'AE',
  'VU',
  'YE',
  'ZW',
];

/** `max_address_lengths` in `_gelato_check_address_length_limit` (models/res_partner.py:55). */
export const GELATO_ADDRESS_MAX_LENGTHS = {
  street: 35,
  street2: 35,
  city: 30,
  zip: 15,
  phone: 25,
} as const;

/** `required_address_fields` in `_gelato_ensure_address_is_complete` (res_partner.py:34). */
export const GELATO_REQUIRED_ADDRESS_FIELDS = [
  'city',
  'country',
  'email',
  'name',
  'street',
] as const;

/** `delivery_type` selection_add entry (models/delivery_carrier.py:13-15). */
export const GELATO_DELIVERY_TYPE = 'gelato';
export const GELATO_DELIVERY_TYPE_SELECTION = { gelato: 'Gelato' } as const;

/** `gelato_shipping_service_type` selection and default (delivery_carrier.py:17-22). */
export const GELATO_SHIPPING_SERVICE_TYPES = {
  normal: 'Standard Delivery',
  express: 'Express Delivery',
} as const;
export type GelatoShippingServiceType = keyof typeof GELATO_SHIPPING_SERVICE_TYPES;
export const DEFAULT_GELATO_SHIPPING_SERVICE_TYPE: GelatoShippingServiceType = 'normal';

/** `gelato_api_key` and `gelato_webhook_secret` on res.company (models/res_company.py:9-10). */
export const GELATO_COMPANY_FIELDS = ['gelato_api_key', 'gelato_webhook_secret'] as const;

/** The related fields of res.config.settings (wizards/res_config_settings.py:9-10). */
export const GELATO_CONFIG_SETTINGS_RELATED_FIELDS = {
  gelato_api_key: 'company_id.gelato_api_key',
  gelato_webhook_secret: 'company_id.gelato_webhook_secret',
} as const;

/** The field `_get_related_fields_variant_template` adds (models/product_template.py:209-211). */
export const GELATO_VARIANT_TEMPLATE_RELATED_FIELDS = ['gelato_product_uid'] as const;

/** The `is_gelato` domain of the print-image one2many fields (product_template.py:28-35, 43-50). */
export const GELATO_PRINT_IMAGE_DOMAIN = { is_gelato: true } as const;

/** `_get_product_document_domain` excludes print images: is_gelato = False (product_template.py:213-215). */
export const GELATO_PRODUCT_DOCUMENT_EXCLUDED_DOMAIN = { is_gelato: false } as const;

/** Print areas renamed before storing: '1' and 'front' become 'default' (product_template.py:180-183). */
export const GELATO_PRINT_AREA_ALIASES = { '1': 'default', front: 'default' } as const;

/** The webhook event and fulfillment statuses (controllers/main.py:38-96). */
export const GELATO_WEBHOOK_EVENT = 'order_status_updated';
export const GELATO_FULFILLMENT_STATUSES = [
  'failed',
  'canceled',
  'in_transit',
  'delivered',
  'returned',
] as const;
export type GelatoFulfillmentStatus = (typeof GELATO_FULFILLMENT_STATUSES)[number];
