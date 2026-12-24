// Field lists and domain builders of pos_self_order (Python models and JS loaders).
// Sources: pos_config.py:103-117,216-226,347-357; pos_preset.py:166-182;
// pos_self_order_custom_link.py:41-47; pos_order.py:24-26,113-117,219-223;
// pos_session.py:10-22; pos_restaurant.py:29-47; res_partner.py:8-17;
// res_country.py:8-10; product_tag.py:13-15; mail_template.py:7-16;
// pos_payment_method.py:16-21; pos_prep_order.py:7-9; pos_prep_line.py:7-9;
// pos_self_order_custom_link.py:41-47; pos_preset.py:166-182;

export const POS_CONFIG_SELF_DATA_FIELDS = [
  'id',
  'name',
  'company_id',
  'journal_id',
  'payment_method_ids',
  'limit_categories',
  'iface_available_categ_ids',
  'module_pos_restaurant',
  'self_ordering_mode',
  'self_ordering_service_mode',
  'self_ordering_default_language_id',
  'self_ordering_available_language_ids',
  'self_ordering_image_home_ids',
  'self_ordering_default_user_id',
  'self_ordering_pay_after',
  'self_ordering_image_brand',
  'self_ordering_image_brand_name',
  'currency_id',
  'has_paper',
  'floor_ids',
  'fiscal_position_ids',
  'receipt_header',
  'receipt_footer',
  'current_session_id',
  'pricelist_id',
  'available_pricelist_ids',
  'default_fiscal_position_id',
  'use_pricelist',
  'module_pos_restaurant',
  'rounding_method',
  'cash_rounding',
  'only_round_cash_method',
  'available_preset_ids',
  'default_preset_id',
  'use_presets',
  'iface_tax_included',
  'status',
  'self_ordering_image_background_ids',
  'preparation_printer_ids',
  'receipt_printer_ids',
  'use_order_printer',
  'other_devices',
  'pos_snooze_ids',
  'self_ordering_primary_color',
  'logo',
  'receipt_address',
  'phone',
  'email',
  'website',
  'tip_product_id',
  'write_date',
] as const;

export const POS_CONFIG_KIOSK_RELOAD_FIELDS: ReadonlySet<string> = new Set([
  'self_ordering_mode',
  'self_ordering_service_mode',
  'self_ordering_pay_after',
  'self_ordering_default_language_id',
  'self_ordering_available_language_ids',
  'self_ordering_image_home_ids',
  'self_ordering_image_background_ids',
  'self_ordering_image_brand',
  'self_ordering_image_brand_name',
  'limit_categories',
  'iface_available_categ_ids',
  'payment_method_ids',
  'use_presets',
  'available_preset_ids',
  'default_preset_id',
  'use_pricelist',
  'pricelist_id',
  'available_pricelist_ids',
  'iface_tax_included',
]);

export const POS_SELF_DATA_MODELS = [
  'pos.session',
  'pos.preset',
  'resource.calendar.attendance',
  'pos.order',
  'pos.order.line',
  'pos.payment',
  'pos.payment.method',
  'res.partner',
  'pos.printer',
  'pos.category',
  'product.template',
  'product.product',
  'product.combo',
  'product.combo.item',
  'res.company',
  'account.tax',
  'account.tax.group',
  'res.country',
  'product.category',
  'product.pricelist',
  'product.pricelist.item',
  'res.currency',
  'account.fiscal.position',
  'res.lang',
  'product.attribute',
  'product.attribute.custom.value',
  'product.template.attribute.line',
  'product.template.attribute.value',
  'product.tag',
  'decimal.precision',
  'uom.uom',
  'pos_self_order.custom_link',
  'restaurant.floor',
  'restaurant.table',
  'account.cash.rounding',
  'res.country.state',
  'mail.template',
  'pos.snooze',
  'pos.prep.order',
  'pos.prep.line',
  'ir.ui.view',
] as const;

export const POS_PRESET_SELF_EXTRA_FIELDS = [
  'service_at',
  'mail_template_id',
  'free_delivery_min_amount',
  'delivery_product_id',
  'delivery_product_price',
  'service_fee',
  'service_fee_product_id',
  'service_fee_type',
  'service_fee_amount',
  'service_fee_based_on',
] as const;
export const POS_PRESET_LOAD_EXTRA_FIELDS = ['mail_template_id', 'service_at'] as const;
export const CUSTOM_LINK_SELF_FIELDS = ['name', 'url', 'style', 'link_html', 'sequence'] as const;
export const POS_SESSION_SELF_FIELDS = [
  'id',
  'user_id',
  'config_id',
  'payment_method_ids',
  'state',
] as const;
export const RESTAURANT_TABLE_SELF_FIELDS = ['table_number', 'identifier', 'floor_id'] as const;
export const RESTAURANT_FLOOR_SELF_FIELDS = ['name', 'table_ids'] as const;
export const RES_PARTNER_SELF_FIELDS = [
  'id',
  'name',
  'email',
  'phone',
  'street',
  'city',
  'zip',
  'country_id',
  'state_id',
  'write_date',
  'property_product_pricelist',
] as const;
export const RES_COUNTRY_SELF_EXTRA_FIELDS = ['state_ids', 'phone_code'] as const;
export const POS_ORDER_SELF_FIELDS = [
  'id',
  'uuid',
  'name',
  'display_name',
  'access_token',
  'date_order',
  'amount_total',
  'amount_paid',
  'amount_return',
  'user_id',
  'amount_tax',
  'lines',
  'pricelist_id',
  'company_id',
  'country_code',
  'sequence_number',
  'session_id',
  'config_id',
  'currency_id',
  'currency_rate',
  'is_refund',
  'has_refundable_lines',
  'state',
  'account_move',
  'preset_id',
  'floating_order_name',
  'general_customer_note',
  'internal_note',
  'nb_print',
  'pos_reference',
  'fiscal_position_id',
  'payment_ids',
  'to_invoice',
  'preset_time',
  'is_singly_invoiced',
  'is_globally_invoiced',
  'is_tipped',
  'tip_amount',
  'ticket_code',
  'tracking_number',
  'email',
  'mobile',
  'table_id',
  'course_ids',
  'table_stand_number',
  'self_ordering_table_id',
  'create_date',
  'write_date',
  'source',
  'partner_id',
  'customer_count',
] as const;
export const POS_SAFE_PAYMENT_FIELDS = [
  'payment_method_id',
  'card_type',
  'card_brand',
  'card_no',
  'cardholder_name',
  'payment_ref_no',
  'payment_method_authcode',
  'payment_method_issuer_bank',
  'payment_method_payment_mode',
  'qr_code',
  'transaction_id',
  'ticket',
  'uuid',
] as const;
export const SELF_ORDER_XML_IDS = ['pos_self_order.DynamicQrReceipt'] as const;

export const ADD_WRITE_DATE = 'write_date';
export function appendWriteDate(fields: readonly string[]): string[] {
  const result = [...fields];
  if (result.length > 0 && !result.includes(ADD_WRITE_DATE)) result.push(ADD_WRITE_DATE);
  return result;
}

export function posSessionSelfDomain(configId: number): unknown[] {
  return [
    ['config_id', '=', configId],
    ['state', 'not in', ['closed', 'closing_control']],
  ];
}

export function posPresetSelfDomain(input: {
  readonly defaultPresetId: number | false;
  readonly availablePresetIds: readonly number[];
}): unknown[] {
  return [
    '|',
    ['id', '=', input.defaultPresetId],
    '&',
    ['available_in_self', '=', true],
    ['id', 'in', [...input.availablePresetIds]],
  ];
}

export function customLinkSelfDomain(configId: number): unknown[] {
  return [['pos_config_ids', 'in', configId]];
}

export function productTagSelfDomain(): unknown[] {
  return [['visible_to_customers', '=', true]];
}

export function mailTemplateLoadDomain(presetMailTemplateIds: readonly number[]): unknown[] {
  return [['id', 'in', [...presetMailTemplateIds]]];
}

export function emptyDomain(): unknown[] {
  return [['id', '=', false]];
}
