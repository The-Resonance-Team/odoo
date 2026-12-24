import { describe, expect, test } from 'bun:test';

import {
  buildWaveCarrierDomain,
  checkExistingWaveCarrier,
  checkNewPotentialLineCarrier,
  computePackShippingWeight,
  enrichAggregatedLinesWithHsCode,
  planMoveLineSalePrice,
  planPutInPackContext,
  recordsetsEqual,
  resolvePackageCarrierType,
  shouldSetPackage,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_move.py
// (pinned 67611077d3ee), lines cited per describe.

describe('planMoveLineSalePrice (_compute_sale_price, :78-95)', () => {
  test('a sale line of the same product prices the delivered quantity', () => {
    expect(
      planMoveLineSalePrice({
        hasSaleLine: true,
        saleLineProductMatches: true,
        listPrice: 10,
        quantityInProductUom: 2,
      }),
    ).toEqual({ kind: 'saleLine' });
  });

  test('otherwise the list price times the quantity is used', () => {
    // :90-93 unit_price = product.list_price; sale_price = unit_price * qty
    expect(
      planMoveLineSalePrice({
        hasSaleLine: true,
        saleLineProductMatches: false,
        listPrice: 10,
        quantityInProductUom: 2,
      }),
    ).toEqual({ kind: 'listPrice', qty: 2, salePrice: 20 });
    expect(
      planMoveLineSalePrice({
        hasSaleLine: false,
        saleLineProductMatches: false,
        listPrice: 10,
        quantityInProductUom: 0.5,
      }),
    ).toEqual({ kind: 'listPrice', qty: 0.5, salePrice: 5 });
  });
});

describe('enrichAggregatedLinesWithHsCode (_get_aggregated_product_quantities, :97-109)', () => {
  test('every aggregated line gains the HS code of its product', () => {
    expect(
      enrichAggregatedLinesWithHsCode([
        { product: { hsCode: '8471.30' }, qty: 2 },
        { product: { hsCode: null }, qty: 1 },
      ]),
    ).toEqual([
      { product: { hsCode: '8471.30' }, qty: 2, hs_code: '8471.30' },
      { product: { hsCode: null }, qty: 1, hs_code: null },
    ]);
  });
});

describe('resolvePackageCarrierType (_get_package_carrier_type_for_pack, :127-139)', () => {
  test('fixed and rule-based methods map to none', () => {
    // :135-137
    expect(
      resolvePackageCarrierType({
        carrierIds: [1n],
        everyLineHasCarrier: true,
        deliveryType: 'fixed',
      }),
    ).toEqual({ kind: 'ok', carrierType: 'none' });
    expect(
      resolvePackageCarrierType({
        carrierIds: [1n],
        everyLineHasCarrier: true,
        deliveryType: 'base_on_rule',
      }),
    ).toEqual({ kind: 'ok', carrierType: 'none' });
  });

  test('other methods keep their delivery type', () => {
    expect(
      resolvePackageCarrierType({
        carrierIds: [1n],
        everyLineHasCarrier: true,
        deliveryType: 'ups',
      }),
    ).toEqual({ kind: 'ok', carrierType: 'ups' });
  });

  test('different carriers or a line without one is an error', () => {
    // test_batch_picking_delivery: different carriers -> UserError
    expect(
      resolvePackageCarrierType({
        carrierIds: [1n, 2n],
        everyLineHasCarrier: true,
        deliveryType: 'fixed',
      }),
    ).toEqual({ kind: 'error', code: 'multipleCarriers' });
    expect(
      resolvePackageCarrierType({
        carrierIds: [1n],
        everyLineHasCarrier: false,
        deliveryType: 'fixed',
      }),
    ).toEqual({ kind: 'error', code: 'multipleCarriers' });
  });
});

describe('planPutInPackContext (_pre_put_in_pack_hook, :111-117)', () => {
  test('the carrier type is added to the context for carrier lines', () => {
    expect(
      planPutInPackContext({
        baseResult: { model: 'stock.put.in.pack' },
        baseContext: { active_id: 1 },
        fromPackageWizard: false,
        hasCarrier: true,
        carrierType: 'ups',
      }),
    ).toEqual({ context: { active_id: 1, default_package_carrier_type: 'ups' } });
  });

  test('the package wizard and carrierless lines leave the context alone', () => {
    expect(
      planPutInPackContext({
        baseResult: {},
        baseContext: { active_id: 1 },
        fromPackageWizard: true,
        hasCarrier: true,
        carrierType: 'ups',
      }),
    ).toEqual({ context: { active_id: 1 } });
    expect(
      planPutInPackContext({
        baseResult: {},
        baseContext: {},
        fromPackageWizard: false,
        hasCarrier: false,
        carrierType: 'ups',
      }),
    ).toEqual({ context: {} });
  });

  test('a falsy super result stays falsy', () => {
    expect(
      planPutInPackContext({
        baseResult: null,
        baseContext: {},
        fromPackageWizard: false,
        hasCarrier: true,
        carrierType: 'ups',
      }),
    ).toBeNull();
  });
});

describe('computePackShippingWeight (_post_put_in_pack_hook, :119-125)', () => {
  test('the context weight wins', () => {
    expect(
      computePackShippingWeight({ contextWeight: 5, hasCarrier: true, computedPackageWeight: 3 }),
    ).toBe(5);
  });

  test('a carrier picking falls back to the package weight', () => {
    // test_put_in_pack_sets_shipping_weight_without_wizard: 2.4 * 5 = 12
    expect(
      computePackShippingWeight({
        contextWeight: null,
        hasCarrier: true,
        computedPackageWeight: 12,
      }),
    ).toBe(12);
  });

  test('a falsy weight sets nothing', () => {
    expect(
      computePackShippingWeight({ contextWeight: 0, hasCarrier: true, computedPackageWeight: 0 }),
    ).toBeNull();
    expect(
      computePackShippingWeight({
        contextWeight: null,
        hasCarrier: false,
        computedPackageWeight: 12,
      }),
    ).toBeNull();
  });
});

describe('shouldSetPackage (_should_set_package, :141-144)', () => {
  test('a carrier line always sets its package', () => {
    expect(shouldSetPackage(true, false)).toBe(true);
    expect(shouldSetPackage(false, true)).toBe(true);
    expect(shouldSetPackage(false, false)).toBe(false);
  });
});

describe('buildWaveCarrierDomain (_get_potential_existing_waves_extra_domain, :146-153)', () => {
  test('without carrier grouping there is no domain', () => {
    expect(
      buildWaveCarrierDomain({
        groupByCarrier: false,
        carrierIds: [1n],
        anyLineWithoutCarrier: false,
      }),
    ).toBeNull();
  });

  test('the carriers are collected, plus false for a carrierless line', () => {
    expect(
      buildWaveCarrierDomain({
        groupByCarrier: true,
        carrierIds: [1n, 2n],
        anyLineWithoutCarrier: true,
      }),
    ).toEqual({ field: 'picking_ids.carrier_id', operator: 'in', value: [1n, 2n, false] });
  });
});

describe('recordsetsEqual', () => {
  test('Odoo recordset equality is set equality', () => {
    expect(recordsetsEqual([1n, 2n], [2n, 1n])).toBe(true);
    expect(recordsetsEqual([1n], [1n, 2n])).toBe(false);
    expect(recordsetsEqual([1n], [2n])).toBe(false);
    expect(recordsetsEqual([], [])).toBe(true);
  });
});

describe('checkExistingWaveCarrier (_is_potential_existing_wave_extra, :155-160)', () => {
  test('the carrier set must equal the wave pickings carrier set', () => {
    expect(
      checkExistingWaveCarrier({
        superResult: true,
        groupByCarrier: true,
        lineCarrierIds: [1n],
        wavePickingCarrierIds: [1n],
      }),
    ).toBe(true);
    expect(
      checkExistingWaveCarrier({
        superResult: true,
        groupByCarrier: true,
        lineCarrierIds: [1n],
        wavePickingCarrierIds: [2n],
      }),
    ).toBe(false);
  });

  test('without grouping only the super result matters', () => {
    expect(
      checkExistingWaveCarrier({
        superResult: true,
        groupByCarrier: false,
        lineCarrierIds: [1n],
        wavePickingCarrierIds: [],
      }),
    ).toBe(true);
    expect(
      checkExistingWaveCarrier({
        superResult: false,
        groupByCarrier: false,
        lineCarrierIds: [1n],
        wavePickingCarrierIds: [1n],
      }),
    ).toBe(false);
  });
});

describe('checkNewPotentialLineCarrier (_is_new_potential_line_extra, :162-167)', () => {
  test('the same equality against a potential line', () => {
    expect(
      checkNewPotentialLineCarrier({
        superResult: true,
        groupByCarrier: true,
        lineCarrierIds: [],
        potentialLineCarrierIds: [],
      }),
    ).toBe(true);
    expect(
      checkNewPotentialLineCarrier({
        superResult: true,
        groupByCarrier: true,
        lineCarrierIds: [1n],
        potentialLineCarrierIds: [],
      }),
    ).toBe(false);
    expect(
      checkNewPotentialLineCarrier({
        superResult: true,
        groupByCarrier: false,
        lineCarrierIds: [1n],
        potentialLineCarrierIds: [],
      }),
    ).toBe(true);
  });
});
