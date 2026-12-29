import { describe, expect, test } from 'bun:test';

import {
  computeKitPackagingUomId,
  selectProcurementAnalyticDistribution,
  selectSourceDocumentId,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/stock_move.py:8-31.

describe('computeKitPackagingUomId (_compute_packaging_uom_id)', () => {
  test('a kit component keeps its own UoM', () => {
    // test_sale_mrp_kit_bom.py:851-872
    // (test_kit_component_packaging_uom_not_converted_so).
    expect(
      computeKitPackagingUomId({ bomType: 'phantom', uomId: 7n, basePackagingUomId: 3n }),
    ).toBe(7n);
  });

  test('a normal BoM line or no BoM line keeps the base packaging UoM', () => {
    expect(computeKitPackagingUomId({ bomType: 'normal', uomId: 7n, basePackagingUomId: 3n })).toBe(
      3n,
    );
    expect(computeKitPackagingUomId({ bomType: null, uomId: 7n, basePackagingUomId: 3n })).toBe(3n);
  });
});

describe('selectSourceDocumentId (_get_source_document)', () => {
  test('the production, then the raw material production, then super()', () => {
    expect(
      selectSourceDocumentId({
        productionId: 1n,
        rawMaterialProductionId: 2n,
        baseDocumentId: 3n,
      }),
    ).toBe(1n);
    expect(
      selectSourceDocumentId({
        productionId: null,
        rawMaterialProductionId: 2n,
        baseDocumentId: 3n,
      }),
    ).toBe(2n);
    expect(
      selectSourceDocumentId({
        productionId: null,
        rawMaterialProductionId: null,
        baseDocumentId: 3n,
      }),
    ).toBe(3n);
  });
});

describe('selectProcurementAnalyticDistribution (_prepare_procurement_values)', () => {
  test('the sale line distribution fills an empty procurement value', () => {
    expect(
      selectProcurementAnalyticDistribution({
        saleLineDistribution: { '10': 100 },
        procurementDistribution: null,
      }),
    ).toEqual({ '10': 100 });
  });

  test('an existing procurement distribution wins', () => {
    expect(
      selectProcurementAnalyticDistribution({
        saleLineDistribution: { '10': 100 },
        procurementDistribution: { '20': 50 },
      }),
    ).toEqual({ '20': 50 });
  });

  test('an empty sale line distribution adds nothing', () => {
    expect(
      selectProcurementAnalyticDistribution({
        saleLineDistribution: {},
        procurementDistribution: null,
      }),
    ).toBeNull();
  });
});
