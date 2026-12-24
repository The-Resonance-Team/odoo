// Expectations ported from odoo-old/addons/sale_stock_margin/tests/test_sale_stock_margin.py
// (post_install tests). Only the pure purchase-price decision and margin
// arithmetic are asserted; ORM, pickings, valuation layers and moves are not.
import { computePriceUnitDelivery } from '@odoo/addon-stock-account';
import { describe, expect, test } from 'bun:test';

import { computeSaleStockMarginPurchasePrice } from '../index';

import { conversion, evaluate, lineInput } from './fixtures';

describe('delivery-added lines, AVCO blends and freight/returns (:372-732)', () => {
  test('test_add_product_on_delivery_price_unit_on_sale: margin 100, margin_percent 0.5', () => {
    const added = evaluate({
      priceUnit: 20,
      productUomQty: 0,
      qtyDelivered: 10,
      superPurchasePrice: 10,
      overrides: { costMethod: 'standard', standardPrice: 10 },
    });
    expect(added.purchasePrice).toBe(10);
    expect(added.margin).toBe(100);
    expect(added.marginPercent).toBe(0.5);
  });

  test('test_avco_calc: 30 / 140 then 60 / 80', () => {
    const first = evaluate({
      priceUnit: 100,
      productUomQty: 2,
      qtyDelivered: 1,
      overrides: {
        costMethod: 'average',
        standardPrice: 30,
        priceUnitFromDelivery: 30,
      },
    });
    expect(first.purchasePrice).toBe(30);
    expect(first.margin).toBe(140);

    const deliveryPriceUnit = computePriceUnitDelivery({
      moves: [
        {
          valuedQty: 1,
          dropshipped: false,
          dropshippedReturned: false,
          isOut: true,
          isIn: false,
          originReturned: false,
          toRefund: false,
        },
        {
          valuedQty: 2,
          dropshipped: false,
          dropshippedReturned: false,
          isOut: true,
          isIn: false,
          originReturned: false,
          toRefund: false,
        },
      ],
      dropshipPriceUnit: 0,
      regularPriceUnit: 60,
      returnedPriceUnit: 0,
      fallbackPriceUnit: 60,
    });
    expect(deliveryPriceUnit).toBe(60);

    const second = evaluate({
      priceUnit: 100,
      productUomQty: 2,
      qtyDelivered: 3,
      overrides: {
        costMethod: 'average',
        standardPrice: 75,
        priceUnitFromDelivery: deliveryPriceUnit,
      },
    });
    expect(second.purchasePrice).toBe(60);
    expect(second.margin).toBe(80);
  });

  test('test_avco_zero_quantity: zero, negative and delivery-only quantities', () => {
    const zeroQty = evaluate({
      priceUnit: 90,
      productUomQty: 0,
      qtyDelivered: 0,
      overrides: { costMethod: 'average', standardPrice: 30 },
    });
    expect(zeroQty.purchasePrice).toBe(30);
    expect(zeroQty.margin).toBe(0);
    expect(zeroQty.marginPercent).toBeNull();

    const returned = evaluate({
      priceUnit: 100,
      productUomQty: 1,
      qtyDelivered: -2,
      overrides: { costMethod: 'average', standardPrice: 33 },
    });
    expect(returned.purchasePrice).toBe(33);
    expect(returned.margin).toBe(67);

    const deliveryOnly = evaluate({
      priceUnit: 0,
      productUomQty: 0,
      qtyDelivered: 2,
      overrides: { costMethod: 'average', standardPrice: 32.5, priceUnitFromDelivery: 32.5 },
    });
    expect(deliveryOnly.purchasePrice).toBe(32.5);
    expect(deliveryOnly.margin).toBe(-65);

    const afterPartialReturn = evaluate({
      priceUnit: 0,
      productUomQty: 0,
      qtyDelivered: 1,
      overrides: {
        costMethod: 'average',
        standardPrice: 30,
        priceUnitFromDelivery: (2 * 32.5 + 1 * 32.5) / 3,
      },
    });
    expect(afterPartialReturn.purchasePrice).toBe(32.5);
    expect(afterPartialReturn.margin).toBe(-32.5);
  });

  test('test_dropship_fifo_purchase_price: 10 before, 20 after validation', () => {
    const before = evaluate({
      priceUnit: 0,
      productUomQty: 1,
      qtyDelivered: 0,
      superPurchasePrice: 10,
      overrides: { moveStates: ['draft'], costMethod: 'fifo', standardPrice: 10 },
    });
    expect(before.purchasePrice).toBe(10);
    const after = evaluate({
      priceUnit: 0,
      productUomQty: 1,
      qtyDelivered: 1,
      overrides: { costMethod: 'fifo', standardPrice: 10, priceUnitFromDelivery: 20 },
    });
    expect(after.purchasePrice).toBe(20);
  });

  test('test_fifo_return_and_redelivery_purchase_price: cost 2', () => {
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({
          costMethod: 'fifo',
          productUomQty: 10,
          qtyDelivered: 10,
          standardPrice: 2,
          priceUnitFromDelivery: 2,
          conversion: conversion(),
        }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 2 });
  });
});
