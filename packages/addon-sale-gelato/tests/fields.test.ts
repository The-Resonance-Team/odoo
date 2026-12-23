import { describe, expect, test } from 'bun:test';

import {
  COUNTRIES_WITHOUT_ZIPCODE,
  DEFAULT_GELATO_SHIPPING_SERVICE_TYPE,
  GELATO_ADDRESS_MAX_LENGTHS,
  GELATO_COMPANY_FIELDS,
  GELATO_CONFIG_SETTINGS_RELATED_FIELDS,
  GELATO_DELIVERY_TYPE,
  GELATO_DELIVERY_TYPE_SELECTION,
  GELATO_FULFILLMENT_STATUSES,
  GELATO_PRINT_AREA_ALIASES,
  GELATO_PRINT_IMAGE_DOMAIN,
  GELATO_PRODUCT_DOCUMENT_EXCLUDED_DOMAIN,
  GELATO_REQUIRED_ADDRESS_FIELDS,
  GELATO_SHIPPING_SERVICE_TYPES,
  GELATO_VARIANT_TEMPLATE_RELATED_FIELDS,
  GELATO_WEBHOOK_EVENT,
} from '../index';

// Odoo source: odoo-old/addons/sale_gelato/{const.py,models,wizards}.
describe('sale_gelato field lists, selections and defaults', () => {
  test("COUNTRIES_WITHOUT_ZIPCODE is const.py's list (const.py:3-70)", () => {
    expect(COUNTRIES_WITHOUT_ZIPCODE).toHaveLength(66);
    expect(COUNTRIES_WITHOUT_ZIPCODE[0]).toBe('AO');
    expect(COUNTRIES_WITHOUT_ZIPCODE[COUNTRIES_WITHOUT_ZIPCODE.length - 1]).toBe('ZW');
    expect(COUNTRIES_WITHOUT_ZIPCODE).toContain('AE');
    expect(COUNTRIES_WITHOUT_ZIPCODE).not.toContain('BE');
  });

  test('the address limits and required fields (res_partner.py:34,55)', () => {
    expect(GELATO_ADDRESS_MAX_LENGTHS).toEqual({
      street: 35,
      street2: 35,
      city: 30,
      zip: 15,
      phone: 25,
    });
    expect(GELATO_REQUIRED_ADDRESS_FIELDS).toEqual(['city', 'country', 'email', 'name', 'street']);
  });

  test('the delivery type selection entry (delivery_carrier.py:13-15)', () => {
    expect(GELATO_DELIVERY_TYPE).toBe('gelato');
    expect(GELATO_DELIVERY_TYPE_SELECTION).toEqual({ gelato: 'Gelato' });
  });

  test('the shipping service types and their default (delivery_carrier.py:17-22)', () => {
    expect(GELATO_SHIPPING_SERVICE_TYPES).toEqual({
      normal: 'Standard Delivery',
      express: 'Express Delivery',
    });
    expect(DEFAULT_GELATO_SHIPPING_SERVICE_TYPE).toBe('normal');
  });

  test('the company fields and the settings related fields (res_company.py:9-10, res_config_settings.py:9-10)', () => {
    expect(GELATO_COMPANY_FIELDS).toEqual(['gelato_api_key', 'gelato_webhook_secret']);
    expect(GELATO_CONFIG_SETTINGS_RELATED_FIELDS).toEqual({
      gelato_api_key: 'company_id.gelato_api_key',
      gelato_webhook_secret: 'company_id.gelato_webhook_secret',
    });
  });

  test('the variant-template related field (product_template.py:209-211)', () => {
    expect(GELATO_VARIANT_TEMPLATE_RELATED_FIELDS).toEqual(['gelato_product_uid']);
  });

  test('the print-image domains (product_template.py:28-35,43-50,213-215)', () => {
    expect(GELATO_PRINT_IMAGE_DOMAIN).toEqual({ is_gelato: true });
    expect(GELATO_PRODUCT_DOCUMENT_EXCLUDED_DOMAIN).toEqual({ is_gelato: false });
  });

  test('front and 1 are renamed to default (product_template.py:180-183)', () => {
    expect(GELATO_PRINT_AREA_ALIASES).toEqual({ '1': 'default', front: 'default' });
  });

  test('the webhook event and statuses (controllers/main.py:38-96)', () => {
    expect(GELATO_WEBHOOK_EVENT).toBe('order_status_updated');
    expect(GELATO_FULFILLMENT_STATUSES).toEqual([
      'failed',
      'canceled',
      'in_transit',
      'delivered',
      'returned',
    ]);
  });
});
