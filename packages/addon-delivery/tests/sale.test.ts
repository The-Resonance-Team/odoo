// Odoo 20 sources:
//   odoo-old/addons/delivery/models/sale_order.py
//   odoo-old/addons/delivery/tests/test_delivery_cost.py
//   odoo-old/addons/delivery/tests/test_delivery_availability.py
import { describe, expect, test } from 'bun:test';

import {
  computeAmountTotalWithoutDelivery,
  computeDeliverySet,
  computeIsAllService,
  computeShippingWeight,
  computeShowShipButton,
  getUpdatePricesLines,
  onchangeOrderLine,
  planOpenDeliveryNoteWizard,
  planOpenDeliveryWizard,
  planRemoveDeliveryLine,
  prepareDeliveryLineVals,
  type DeliverySaleLine,
} from '../index';

const line = (overrides: Partial<DeliverySaleLine> = {}): DeliverySaleLine => ({
  id: 1n,
  priceTotal: 0,
  productQty: 1,
  productUomQty: 1,
  ...overrides,
});

describe('sale.order delivery computes (sale_order.py:26-74)', () => {
  test('_compute_is_service_products: all non-display lines are services', () => {
    expect(computeIsAllService([])).toBe(true);
    expect(computeIsAllService([line({ productType: 'service' })])).toBe(true);
    expect(
      computeIsAllService([line({ productType: 'service' }), line({ productType: 'consu' })]),
    ).toBe(false);
    expect(
      computeIsAllService([
        line({ productType: 'consu', displayType: 'line_section' }),
        line({ productType: 'service' }),
      ]),
    ).toBe(true);
  });

  test('_compute_amount_total_without_delivery subtracts delivery price totals', () => {
    expect(
      computeAmountTotalWithoutDelivery({
        amountTotal: 100,
        lines: [line({ priceTotal: 10, isDelivery: true }), line({ priceTotal: 20 })],
      }),
    ).toBe(90);
  });

  test('_compute_delivery_state: any delivery line', () => {
    expect(computeDeliverySet([line(), line({ isDelivery: true })])).toBe(true);
    expect(computeDeliverySet([line()])).toBe(false);
  });

  test('onchange_order_line only sets the recompute flag to true', () => {
    expect(onchangeOrderLine([line()])).toBeUndefined();
    expect(onchangeOrderLine([line({ isDelivery: true })])).toBe(true);
  });

  test('_compute_show_ship_button', () => {
    const delivered = line({
      productType: 'consu',
      qtyDelivered: 1,
      productUomQty: 3,
      qtyDeliveredMethod: 'manual',
    });
    expect(computeShowShipButton({ state: 'sale', deliverySet: true, lines: [delivered] })).toBe(
      true,
    );
    expect(
      computeShowShipButton({
        state: 'sale',
        deliverySet: true,
        lines: [{ ...delivered, qtyDelivered: 3 }],
      }),
    ).toBe(false);
    expect(
      computeShowShipButton({
        state: 'sale',
        deliverySet: true,
        lines: [{ ...delivered, qtyDeliveredMethod: 'stock_move' }],
      }),
    ).toBe(false);
    expect(computeShowShipButton({ state: 'draft', deliverySet: true, lines: [delivered] })).toBe(
      false,
    );
  });

  test('_get_update_prices_lines excludes delivery lines', () => {
    expect(
      getUpdatePricesLines([line({ id: 1n }), line({ id: 2n, isDelivery: true })]).map((l) => l.id),
    ).toEqual([1n]);
  });
});

describe('_remove_delivery_line (sale_order.py:76-100)', () => {
  test('nothing to do without a delivery line', () => {
    expect(planRemoveDeliveryLine({ lines: [line()] })).toEqual({ toDelete: [], error: null });
  });

  test('un-invoiced delivery lines are deleted', () => {
    expect(
      planRemoveDeliveryLine({
        lines: [
          line({ id: 7n, isDelivery: true, qtyInvoiced: 0 }),
          line({ id: 8n, isDelivery: true, qtyInvoiced: 2 }),
        ],
      }),
    ).toEqual({ toDelete: [7n], error: null });
  });

  test('only invoiced delivery lines raise the listing error', () => {
    const plan = planRemoveDeliveryLine({
      lines: [
        line({
          isDelivery: true,
          qtyInvoiced: 1,
          priceUnit: 10,
          productDisplayName: 'Delivery',
        }),
      ],
    });
    expect(plan.toDelete).toEqual([]);
    expect(plan.error).toBe(
      'You can not update the shipping costs on an order where it was already invoiced!\n\nThe following delivery lines (product, invoiced quantity and price) have already been processed:\n\n- Delivery: 1 x 10',
    );
  });
});

describe('delivery wizard and note actions (sale_order.py:109-155)', () => {
  const actionBase = {
    orderId: 1n,
    shippingWeight: 7,
    viewId: 9n,
    availableCarrierIds: [] as bigint[],
  };

  test('the partner delivery method is the default when available', () => {
    const action = planOpenDeliveryWizard({
      ...actionBase,
      shippingPartnerCarrierId: 3n,
      availableCarrierIds: [3n],
    });
    expect(action.context).toEqual({
      default_order_id: 1n,
      default_carrier_id: 3n,
      default_total_weight: 7,
    });
    expect(action.name).toBe('Add a delivery method');
    expect(action.views).toEqual([[9n, 'form']]);
  });

  test('an unavailable or archived carrier is not the default', () => {
    expect(
      planOpenDeliveryWizard({ ...actionBase, shippingPartnerCarrierId: 3n }).context
        .default_carrier_id,
    ).toBeNull();
    expect(
      planOpenDeliveryWizard({
        ...actionBase,
        shippingPartnerCarrierId: 3n,
        shippingPartnerCarrierActive: false,
      }).context.default_carrier_id,
    ).toBeNull();
  });

  test('the commercial partner carrier is the fallback', () => {
    expect(
      planOpenDeliveryWizard({
        ...actionBase,
        shippingPartnerCarrierId: 3n,
        shippingPartnerCarrierActive: false,
        commercialPartnerCarrierId: 4n,
        availableCarrierIds: [4n],
      }).context.default_carrier_id,
    ).toBe(4n);
  });

  test('a recompute keeps the order carrier and its name', () => {
    const action = planOpenDeliveryWizard({
      ...actionBase,
      carrierRecompute: true,
      carrierId: 5n,
      availableCarrierIds: [],
    });
    expect(action.context.default_carrier_id).toBe(5n);
    expect(action.name).toBe('Update shipping cost');
  });

  test('the delivery note action creates a line per consumable order line', () => {
    const action = planOpenDeliveryNoteWizard({
      carrierId: 2n,
      orderId: 1n,
      orderName: 'SO001',
      lines: [
        { id: 10n, productType: 'consu' },
        { id: 11n, productType: 'service' },
        { id: 12n, productType: 'consu' },
      ],
    });
    expect(action.name).toBe('Ship Order SO001');
    expect(action.context).toEqual({
      default_dm_id: 2n,
      default_so_id: 1n,
      default_note_line_ids: [{ sol_id: 10n }, { sol_id: 12n }],
    });
  });
});

describe('_prepare_delivery_line_vals (sale_order.py:157-191)', () => {
  const base = {
    orderId: 1n,
    carrierName: 'Carrier',
    carrierProduct: { id: 4n, uomId: 5n },
    priceUnit: 10,
    taxIds: [1n],
    hasPartner: true,
    hasFiscalPosition: false,
    currencyRounding: 0.01,
  };

  test('the line values', () => {
    expect(prepareDeliveryLineVals({ ...base, lastLineSequence: 2 })).toEqual({
      order_id: 1n,
      name: 'Carrier',
      price_unit: 10,
      product_uom_qty: 1,
      product_id: 4n,
      product_uom_id: 5n,
      tax_ids: [6, 0, [1n]],
      is_delivery: true,
      sequence: 3,
    });
    expect(prepareDeliveryLineVals(base).sequence).toBeUndefined();
  });

  test('the product sale description is appended', () => {
    expect(
      prepareDeliveryLineVals({
        ...base,
        carrierProduct: { id: 4n, uomId: 5n, descriptionSale: 'Express' },
      }).name,
    ).toBe('Carrier: Express');
  });

  test('a free-over carrier at zero price says Free Shipping', () => {
    expect(prepareDeliveryLineVals({ ...base, priceUnit: 0, freeOver: true }).name).toBe(
      'Carrier\nFree Shipping',
    );
    expect(prepareDeliveryLineVals({ ...base, priceUnit: 5, freeOver: true }).name).toBe('Carrier');
  });

  test('a fiscal position maps the taxes', () => {
    expect(
      prepareDeliveryLineVals({
        ...base,
        hasFiscalPosition: true,
        mapTaxIds: (ids) => ids.map((id) => id + 10n),
      }).tax_ids,
    ).toEqual([6, 0, [11n]]);
  });
});

describe('_get_estimated_weight (sale_order.py:197-214)', () => {
  test('only positive consumable non-delivery lines count (test_estimated_weight)', () => {
    expect(
      computeShippingWeight([
        line({ productType: 'consu', productUomQty: 1, productQty: 1, productWeight: 1 }),
        line({ productType: 'consu', productUomQty: -1, productQty: -1, productWeight: 1 }),
        line({ productType: 'service', productUomQty: 1, productQty: 1, productWeight: 1 }),
        line({ productType: 'consu', isDelivery: true, productQty: 1, productWeight: 1 }),
        line({ productType: 'consu', displayType: 'line_note', productQty: 1, productWeight: 1 }),
      ]),
    ).toBe(1);
  });
});
