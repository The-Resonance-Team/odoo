import { describe, expect, test } from 'bun:test';

import {
  ADD_WRITE_DATE,
  ADDRESS_FIELDS,
  CUSTOM_LINK_SELF_FIELDS,
  CUSTOM_LINK_STYLES,
  DEFAULTS,
  DELIVERY_ADDRESS_MESSAGES,
  EARTH_RADIUS_KM,
  IMPERIAL_COUNTRY_CODES,
  MILES_TO_KM,
  ORDER_SOURCES,
  POS_CONFIG_KIOSK_RELOAD_FIELDS,
  POS_CONFIG_SELF_DATA_FIELDS,
  POS_ORDER_SELF_FIELDS,
  POS_PRESET_LOAD_EXTRA_FIELDS,
  POS_PRESET_SELF_EXTRA_FIELDS,
  POS_SAFE_PAYMENT_FIELDS,
  POS_SELF_DATA_MODELS,
  POS_SESSION_SELF_FIELDS,
  PRESET_SERVICE_AT_SELECTION,
  RESTAURANT_FLOOR_SELF_FIELDS,
  RESTAURANT_TABLE_SELF_FIELDS,
  RES_COUNTRY_SELF_EXTRA_FIELDS,
  RES_PARTNER_SELF_FIELDS,
  SELF_ORDERING_MODES,
  SELF_ORDERING_PAY_AFTER_SELECTION,
  SELF_ORDERING_SERVICE_MODES,
  SELF_ORDERING_SERVICE_MODE_SELECTION,
  SELF_ORDERING_STATUS_SELECTION,
  SELF_ORDER_XML_IDS,
  SNOOZE_SELF_ORDERING_TYPE,
  SPLASH_BACKGROUND,
  SPLASH_IMAGE_NAMES,
  SelfOrderUserError,
  SelfOrderValidationError,
  appendWriteDate,
  customLinkSelfDomain,
  displayBigTrackingNumber,
  emptyDomain,
  escapeMarkup,
  isDefaultUserCandidate,
  isKioskMode,
  isValidCustomLinkStyle,
  mailTemplateLoadDomain,
  onboardingKioskScenarioAllowed,
  posPresetSelfDomain,
  productTagSelfDomain,
  selfOrderLinkTitle,
  selfOrderProductsUrl,
  selfOrderingModeSelection,
  selfOrderingServiceModeSelection,
} from '../index';
import { CART_TIP_PERCENTAGES } from '../pages';
import { RECEIPT_CONTENT_SECURITY_POLICY } from '../controllers';

describe('pos_self_order constants, field lists and domain builders', () => {
  test('selection maps and shared constants', () => {
    expect(SELF_ORDERING_MODES).toEqual(['nothing', 'consultation', 'mobile', 'kiosk']);
    expect(SELF_ORDERING_SERVICE_MODES).toEqual(['counter', 'table', 'dynamic_qr']);
    expect(selfOrderingModeSelection()).toHaveLength(4);
    expect(selfOrderingServiceModeSelection()).toHaveLength(3);
    expect(SELF_ORDERING_SERVICE_MODE_SELECTION).toEqual({
      counter: 'Pickup zone',
      table: 'Table',
      dynamic_qr: 'Dynamic QR',
    });
    expect(SELF_ORDERING_PAY_AFTER_SELECTION).toEqual({ meal: 'Meal', each: 'Each Order' });
    expect(SELF_ORDERING_STATUS_SELECTION).toEqual({ inactive: 'Inactive', active: 'Active' });
    expect(PRESET_SERVICE_AT_SELECTION).toEqual({
      counter: 'Pickup zone',
      table: 'Table',
      delivery: 'Delivery',
    });
    expect(CUSTOM_LINK_STYLES).toContain('primary');
    expect(CART_TIP_PERCENTAGES).toEqual([15, 20, 25]);
    expect(DEFAULTS).toMatchObject({ selfOrderingMode: 'nothing', deliveryMaxDistanceKm: 10 });
    expect(ORDER_SOURCES).toEqual(['mobile', 'kiosk']);
    expect(SNOOZE_SELF_ORDERING_TYPE).toBe('self-ordering');
    expect(EARTH_RADIUS_KM).toBe(6371);
    expect(MILES_TO_KM).toBe(1.60934);
    expect(DELIVERY_ADDRESS_MESSAGES.address).toContain("couldn't locate this address");
    expect(DELIVERY_ADDRESS_MESSAGES.delivery).toContain("isn't available");
    expect(RECEIPT_CONTENT_SECURITY_POLICY).toBe(
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
    );
    expect(IMPERIAL_COUNTRY_CODES.has('US')).toBe(true);
    expect(ADDRESS_FIELDS).toContain('delivery_from_street');
    expect(SPLASH_IMAGE_NAMES).toEqual(['landing_01.jpg', 'landing_02.jpg', 'landing_03.jpg']);
    expect(SPLASH_BACKGROUND.name).toBe('background.jpg');
  });

  test('field lists match the addon loaders', () => {
    expect(POS_CONFIG_SELF_DATA_FIELDS).toContain('self_ordering_mode');
    expect(POS_CONFIG_SELF_DATA_FIELDS).toContain('self_ordering_primary_color');
    expect(POS_CONFIG_SELF_DATA_FIELDS).toContain('pos_snooze_ids');
    expect(POS_CONFIG_KIOSK_RELOAD_FIELDS.has('iface_tax_included')).toBe(true);
    expect(POS_SELF_DATA_MODELS).toContain('pos.preset');
    expect(POS_SELF_DATA_MODELS).toContain('product.template');
    expect(POS_SELF_DATA_MODELS).toContain('ir.ui.view');
    expect(POS_PRESET_SELF_EXTRA_FIELDS).toContain('service_fee_based_on');
    expect(POS_PRESET_LOAD_EXTRA_FIELDS).toEqual(['mail_template_id', 'service_at']);
    expect(CUSTOM_LINK_SELF_FIELDS).toEqual(['name', 'url', 'style', 'link_html', 'sequence']);
    expect(POS_SESSION_SELF_FIELDS).toEqual([
      'id',
      'user_id',
      'config_id',
      'payment_method_ids',
      'state',
    ]);
    expect(RESTAURANT_TABLE_SELF_FIELDS).toEqual(['table_number', 'identifier', 'floor_id']);
    expect(RESTAURANT_FLOOR_SELF_FIELDS).toEqual(['name', 'table_ids']);
    expect(RES_PARTNER_SELF_FIELDS).toContain('property_product_pricelist');
    expect(RES_COUNTRY_SELF_EXTRA_FIELDS).toEqual(['state_ids', 'phone_code']);
    expect(POS_ORDER_SELF_FIELDS).toContain('partner_id');
    expect(POS_ORDER_SELF_FIELDS).toContain('self_ordering_table_id');
    expect(POS_SAFE_PAYMENT_FIELDS).toContain('payment_method_id');
    expect(POS_SAFE_PAYMENT_FIELDS).toContain('uuid');
    expect(SELF_ORDER_XML_IDS).toEqual(['pos_self_order.DynamicQrReceipt']);
  });

  test('appendWriteDate and domain builders', () => {
    expect(ADD_WRITE_DATE).toBe('write_date');
    expect(appendWriteDate(['a'])).toEqual(['a', 'write_date']);
    expect(appendWriteDate(['a', 'write_date'])).toEqual(['a', 'write_date']);
    expect(appendWriteDate([])).toEqual([]);
    expect(customLinkSelfDomain(3)).toEqual([['pos_config_ids', 'in', 3]]);
    expect(productTagSelfDomain()).toEqual([['visible_to_customers', '=', true]]);
    expect(mailTemplateLoadDomain([1, 2])).toEqual([['id', 'in', [1, 2]]]);
    expect(emptyDomain()).toEqual([['id', '=', false]]);
    expect(posPresetSelfDomain({ defaultPresetId: 1, availablePresetIds: [2] })).toEqual([
      '|',
      ['id', '=', 1],
      '&',
      ['available_in_self', '=', true],
      ['id', 'in', [2]],
    ]);
  });

  test('small config helpers and errors', () => {
    expect(
      isDefaultUserCandidate({ companyId: false, companyIds: [], isPosManager: false }, 1),
    ).toBe(true);
    expect(isDefaultUserCandidate({ companyId: 2, companyIds: [2], isPosManager: false }, 1)).toBe(
      false,
    );
    expect(displayBigTrackingNumber()).toBe(true);
    expect(isKioskMode('kiosk')).toBe(true);
    expect(isKioskMode('mobile')).toBe(false);
    expect(selfOrderProductsUrl(7)).toBe('/pos-self/7/products');
    expect(selfOrderLinkTitle('Bar')).toBe('Self Order Bar');
    expect(selfOrderLinkTitle('Bar', 3)).toBe('Self Order Bar - Table id 3');
    expect(onboardingKioskScenarioAllowed(true)).toBe(true);
    expect(onboardingKioskScenarioAllowed(false)).toBe(false);
    expect(escapeMarkup('<tag attr="x">&')).toBe('&lt;tag attr=&#34;x&#34;&gt;&amp;');
    expect(isValidCustomLinkStyle('danger')).toBe(true);
    expect(isValidCustomLinkStyle('neon')).toBe(false);
    const userError = new SelfOrderUserError('bad');
    expect(userError.name).toBe('UserError');
    expect(userError.message).toBe('bad');
    const validationError = new SelfOrderValidationError('bad');
    expect(validationError.name).toBe('ValidationError');
  });
});
