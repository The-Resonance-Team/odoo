import { describe, expect, test } from 'bun:test';

import {
  EXPIRY_DATE_ON_DELIVERY_SLIP_GROUP,
  computeGroupLotOnDeliverySlipOnchange,
  computeGroupStockProductionLotOnchange,
  computeLightGroupXmlids,
  computeModuleProductExpiryOnchange,
  computeSchedulerTasksToDo,
  computeWithExpirationContext,
  planSchedulerRun,
  planTemplateWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/product_expiry/models/ (pinned
// 67611077d3ee), lines cited per describe. product_expiry has no Odoo test
// covering these settings, product template or scheduler paths.

describe('planTemplateWrite (product_product.py:56-59)', () => {
  // test_no_expiration_wizard_when_tracking_removed (test_stock_lot.py:780-808)
  // clears the tracking and expects use_expiration_date to follow.
  test('clearing the tracking disables expiration dates', () => {
    expect(planTemplateWrite({ tracking: false })).toEqual({
      tracking: false,
      use_expiration_date: false,
    });
    expect(planTemplateWrite({ tracking: '' })).toEqual({
      tracking: '',
      use_expiration_date: false,
    });
  });

  test('a kept tracking leaves the values alone', () => {
    expect(planTemplateWrite({ tracking: 'lot' })).toEqual({ tracking: 'lot' });
    expect(planTemplateWrite({ name: 'Apple' })).toEqual({ name: 'Apple' });
  });
});

describe('computeWithExpirationContext (product_product.py:11-12)', () => {
  test('the gather context carries today', () => {
    expect(computeWithExpirationContext('2026-12-17')).toEqual({ with_expiration: '2026-12-17' });
  });
});

describe('settings onchanges (res_config_settings.py:13-27)', () => {
  test('_onchange_group_lot_on_delivery_slip disables the expiry display', () => {
    expect(
      computeGroupLotOnDeliverySlipOnchange({
        groupLotOnDeliverySlip: false,
        groupExpiryDateOnDeliverySlip: true,
      }),
    ).toBe(false);
    expect(
      computeGroupLotOnDeliverySlipOnchange({
        groupLotOnDeliverySlip: true,
        groupExpiryDateOnDeliverySlip: true,
      }),
    ).toBe(true);
  });

  test('_onchange_group_stock_production_lot enables product_expiry', () => {
    expect(
      computeGroupStockProductionLotOnchange({
        groupStockProductionLot: true,
        moduleProductExpiry: false,
      }),
    ).toBe(true);
    expect(
      computeGroupStockProductionLotOnchange({
        groupStockProductionLot: false,
        moduleProductExpiry: false,
      }),
    ).toBe(false);
  });

  test('_onchange_module_product_expiry disables the expiry display', () => {
    expect(
      computeModuleProductExpiryOnchange({
        moduleProductExpiry: false,
        groupExpiryDateOnDeliverySlip: true,
      }),
    ).toBe(false);
    expect(
      computeModuleProductExpiryOnchange({
        moduleProductExpiry: true,
        groupExpiryDateOnDeliverySlip: true,
      }),
    ).toBe(true);
  });
});

describe('computeLightGroupXmlids (res_groups.py:9-13)', () => {
  test('the expiry group is appended to the super groups', () => {
    expect(computeLightGroupXmlids(['stock.group_production_lot'])).toEqual([
      'stock.group_production_lot',
      EXPIRY_DATE_ON_DELIVERY_SLIP_GROUP,
    ]);
  });
});

describe('scheduler (stock_rule.py:8-17)', () => {
  test('the lot alert always runs and a new cursor commits progress', () => {
    expect(planSchedulerRun(true)).toEqual({
      runLotAlertDateExceeded: true,
      commitProgress: true,
    });
    expect(planSchedulerRun(false)).toEqual({
      runLotAlertDateExceeded: true,
      commitProgress: false,
    });
  });

  test('the task count includes the lot alert', () => {
    expect(computeSchedulerTasksToDo(3)).toBe(4);
  });
});
