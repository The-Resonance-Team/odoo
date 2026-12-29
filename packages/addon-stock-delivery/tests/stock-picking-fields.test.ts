import { describe, expect, test } from 'bun:test';

import {
  buildPossibleBatchesCarrierDomain,
  buildPossiblePickingsCarrierDomain,
  buildReturnLabelDomain,
  buildSaleDeliveryLineValues,
  checkAutoBatchableWeight,
  computeAutoBatchDescription,
  computeCarrierName,
  computeCarrierResetValues,
  planAddDeliveryCostToSo,
  planAutoprintReportActions,
  selectCompanyCarrierIds,
  selectMatchingDeliveryLineIds,
  shouldComputeCarrierTrackingUrl,
  shouldGenerateCommercialInvoice,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_picking.py
// (pinned 67611077d3ee), lines cited per describe.

describe('shouldGenerateCommercialInvoice (_should_generate_commercial_invoice, :257-259)', () => {
  test('different countries need one', () => {
    expect(shouldGenerateCommercialInvoice(1n, 2n)).toBe(true);
  });

  test('the same country does not', () => {
    expect(shouldGenerateCommercialInvoice(1n, 1n)).toBe(false);
    expect(shouldGenerateCommercialInvoice(null, null)).toBe(false);
  });
});

describe('computeCarrierResetValues (_reset_carrier_id, :268-275)', () => {
  test('the carrier and the price are cleared', () => {
    // :272-275 _create_return: no carrier integration of returns
    expect(computeCarrierResetValues()).toEqual({ carrier_id: null, carrier_price: 0 });
  });
});

describe('checkAutoBatchableWeight (_is_auto_batchable, :277-285)', () => {
  test('without a maximum weight the picking is mergeable', () => {
    expect(
      checkAutoBatchableWeight({ pickingWeight: 100, otherPickingWeight: 0, batchMaxWeight: 0 }),
    ).toBe(true);
  });

  test('the sum must stay under the maximum', () => {
    expect(
      checkAutoBatchableWeight({ pickingWeight: 4, otherPickingWeight: 6, batchMaxWeight: 10 }),
    ).toBe(true);
    expect(
      checkAutoBatchableWeight({ pickingWeight: 4, otherPickingWeight: 7, batchMaxWeight: 10 }),
    ).toBe(false);
  });
});

describe('computeAutoBatchDescription (_get_auto_batch_description, :287-291)', () => {
  test('the carrier name is appended when batches group by carrier', () => {
    expect(
      computeAutoBatchDescription({
        baseDescription: 'WH/OUT/1',
        groupByCarrier: true,
        carrierName: 'DHL',
      }),
    ).toBe('WH/OUT/1, DHL');
    expect(
      computeAutoBatchDescription({
        baseDescription: '',
        groupByCarrier: true,
        carrierName: 'DHL',
      }),
    ).toBe('DHL');
  });

  test('without grouping or carrier the description is unchanged', () => {
    expect(
      computeAutoBatchDescription({
        baseDescription: 'WH/OUT/1',
        groupByCarrier: false,
        carrierName: 'DHL',
      }),
    ).toBe('WH/OUT/1');
    expect(
      computeAutoBatchDescription({
        baseDescription: 'WH/OUT/1',
        groupByCarrier: true,
        carrierName: null,
      }),
    ).toBe('WH/OUT/1');
  });
});

describe('computeCarrierName (_get_carrier_name, :293-301)', () => {
  test('fixed and rule-based methods use the carrier name', () => {
    expect(
      computeCarrierName({ hasCarrier: true, deliveryType: 'fixed', carrierName: 'DHL' }),
    ).toBe('DHL');
    expect(
      computeCarrierName({ hasCarrier: true, deliveryType: 'base_on_rule', carrierName: 'DHL' }),
    ).toBe('DHL');
  });

  test('other methods use the delivery type and no carrier is None', () => {
    // :299-301
    expect(computeCarrierName({ hasCarrier: true, deliveryType: 'ups', carrierName: 'DHL' })).toBe(
      'ups',
    );
    expect(
      computeCarrierName({ hasCarrier: false, deliveryType: 'ups', carrierName: 'DHL' }),
    ).toBeNull();
  });
});

describe('planAutoprintReportActions (_get_autoprint_report_actions, :303-315)', () => {
  test('each flag adds its report action', () => {
    expect(
      planAutoprintReportActions({ autoPrintCarrierLabels: true, autoPrintExportDocuments: true }),
    ).toEqual({
      reportXmlIds: [
        'stock_delivery.action_report_shipping_labels',
        'stock_delivery.action_report_shipping_docs',
      ],
    });
  });

  test('no flag means no report', () => {
    expect(
      planAutoprintReportActions({
        autoPrintCarrierLabels: false,
        autoPrintExportDocuments: false,
      }),
    ).toEqual({ reportXmlIds: [] });
  });
});

describe('carrier domains (_get_possible_pickings_domain, :317-321; _get_possible_batches_domain, :323-327)', () => {
  test('without carrier grouping there is no extra domain', () => {
    expect(buildPossiblePickingsCarrierDomain({ groupByCarrier: false, carrierId: 3n })).toBeNull();
    expect(buildPossibleBatchesCarrierDomain({ groupByCarrier: false, carrierId: 3n })).toBeNull();
  });

  test('the picking domain filters on its carrier, false when unset', () => {
    // test_auto_batch_group_by_carrier_and_product
    expect(buildPossiblePickingsCarrierDomain({ groupByCarrier: true, carrierId: 3n })).toEqual({
      field: 'carrier_id',
      operator: '=',
      value: 3n,
    });
    expect(buildPossiblePickingsCarrierDomain({ groupByCarrier: true, carrierId: null })).toEqual({
      field: 'carrier_id',
      operator: '=',
      value: false,
    });
  });

  test('the batch domain filters on its pickings carrier', () => {
    expect(buildPossibleBatchesCarrierDomain({ groupByCarrier: true, carrierId: 3n })).toEqual({
      field: 'picking_ids.carrier_id',
      operator: '=',
      value: 3n,
    });
  });
});

describe('selectCompanyCarrierIds (_compute_allowed_carrier_ids, :36-43)', () => {
  test('companyless and same-company carriers are allowed', () => {
    // :40-42 not c.company_id or c.company_id == picking.company_id
    expect(
      selectCompanyCarrierIds(
        [
          { carrierId: 1n, companyId: null },
          { carrierId: 2n, companyId: 5n },
          { carrierId: 3n, companyId: 6n },
        ],
        5n,
      ),
    ).toEqual([1n, 2n]);
  });
});

describe('shouldComputeCarrierTrackingUrl (_compute_carrier_tracking_url, :45-48)', () => {
  test('both a carrier and a tracking reference are needed', () => {
    expect(shouldComputeCarrierTrackingUrl({ hasCarrier: true, hasTrackingRef: true })).toBe(true);
    expect(shouldComputeCarrierTrackingUrl({ hasCarrier: true, hasTrackingRef: false })).toBe(
      false,
    );
    expect(shouldComputeCarrierTrackingUrl({ hasCarrier: false, hasTrackingRef: true })).toBe(
      false,
    );
  });
});

describe('buildReturnLabelDomain (_compute_return_label, :58-63)', () => {
  test('the attachments are named with the return label prefix', () => {
    expect(buildReturnLabelDomain('LabelReturn-ups')).toEqual({
      resModel: 'stock.picking',
      namePattern: 'LabelReturn-ups%',
    });
  });
});

describe('delivery line helpers (_get_matching_delivery_lines, :194-199; _prepare_sale_delivery_line_vals, :201-206)', () => {
  test('only zero-priced delivery lines of the carrier product match', () => {
    expect(
      selectMatchingDeliveryLineIds(
        [
          { lineId: 1n, isDelivery: true, priceUnit: 0, productId: 9n },
          { lineId: 2n, isDelivery: true, priceUnit: 5, productId: 9n },
          { lineId: 3n, isDelivery: false, priceUnit: 0, productId: 9n },
          { lineId: 4n, isDelivery: true, priceUnit: 0, productId: 8n },
        ],
        9n,
      ),
    ).toEqual([1n]);
  });

  test('the prepared values are the real price and the carrier name', () => {
    expect(buildSaleDeliveryLineValues(40, 'DHL')).toEqual({ price_unit: 40, name: 'DHL' });
  });
});

describe('planAddDeliveryCostToSo (_add_delivery_cost_to_so, :208-216)', () => {
  test('a real-cost carrier with a price updates the matching line', () => {
    // test_delivery_real_cost: the delivery line goes from 0 to the carrier price
    expect(
      planAddDeliveryCostToSo({
        hasSaleOrder: true,
        invoicePolicy: 'real',
        carrierPrice: 40,
        matchingLineIds: [1n],
      }),
    ).toEqual({ updateLineIds: [1n], createLine: false });
  });

  test('without a matching line one is created first', () => {
    expect(
      planAddDeliveryCostToSo({
        hasSaleOrder: true,
        invoicePolicy: 'real',
        carrierPrice: 40,
        matchingLineIds: [],
      }),
    ).toEqual({ updateLineIds: [], createLine: true });
  });

  test('no sale order, another policy or a zero price does nothing', () => {
    expect(
      planAddDeliveryCostToSo({
        hasSaleOrder: false,
        invoicePolicy: 'real',
        carrierPrice: 40,
        matchingLineIds: [1n],
      }),
    ).toBeNull();
    expect(
      planAddDeliveryCostToSo({
        hasSaleOrder: true,
        invoicePolicy: 'order',
        carrierPrice: 40,
        matchingLineIds: [1n],
      }),
    ).toBeNull();
    expect(
      planAddDeliveryCostToSo({
        hasSaleOrder: true,
        invoicePolicy: 'real',
        carrierPrice: 0,
        matchingLineIds: [1n],
      }),
    ).toBeNull();
  });
});
