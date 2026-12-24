import { describe, expect, test } from 'bun:test';

import {
  computeIsMto,
  computeProductUpdatable,
  computeQtyProcurement,
  preparePurchaseServiceOrderValues,
} from '../index';
import type { DropshipPurchaseLine, MtoRuleRef, PickingTypeCandidate } from '../index';

// Odoo 20 source: odoo-old/addons/stock_dropshipping/models/sale.py.

const supplierToCustomer: MtoRuleRef = {
  routeId: 10n,
  sourceUsage: 'supplier',
  destinationUsage: 'customer',
};

const mtoInput = {
  displayQtyWidget: true,
  isMto: false,
  lineRouteIds: [] as bigint[],
  productRouteIds: [] as bigint[],
  categoryTotalRouteIds: [] as bigint[],
  rules: [] as MtoRuleRef[],
};

describe('computeIsMto (_compute_is_mto, :30-40)', () => {
  test('a supplier to customer rule on a line route makes the line MTO', () => {
    // :36-39.
    expect(computeIsMto({ ...mtoInput, lineRouteIds: [10n], rules: [supplierToCustomer] })).toBe(
      true,
    );
  });

  test('an already MTO line is left alone', () => {
    // :33 if not display_qty_widget or is_mto: continue.
    expect(computeIsMto({ ...mtoInput, isMto: true, rules: [supplierToCustomer] })).toBe(true);
  });

  test('a hidden quantity widget skips the compute', () => {
    expect(
      computeIsMto({
        ...mtoInput,
        displayQtyWidget: false,
        lineRouteIds: [10n],
        rules: [supplierToCustomer],
      }),
    ).toBe(false);
  });

  test('product and category routes are used when the line has none', () => {
    // :34 line.route_ids or product.route_ids + categ.total_route_ids.
    expect(
      computeIsMto({
        ...mtoInput,
        productRouteIds: [10n],
        categoryTotalRouteIds: [20n],
        rules: [supplierToCustomer],
      }),
    ).toBe(true);
  });

  test('line routes replace the product routes', () => {
    expect(
      computeIsMto({
        ...mtoInput,
        lineRouteIds: [20n],
        productRouteIds: [10n],
        rules: [supplierToCustomer],
      }),
    ).toBe(false);
  });

  test('a rule on another route is ignored', () => {
    expect(computeIsMto({ ...mtoInput, lineRouteIds: [20n], rules: [supplierToCustomer] })).toBe(
      false,
    );
  });

  test('another picking type direction does not make the line MTO', () => {
    const internalToCustomer = { ...supplierToCustomer, sourceUsage: 'internal' };
    expect(computeIsMto({ ...mtoInput, lineRouteIds: [10n], rules: [internalToCustomer] })).toBe(
      false,
    );
  });
});

const uom = (id: bigint, factor: number) => ({ id, factor });
const line = (overrides: Partial<DropshipPurchaseLine> = {}): DropshipPurchaseLine => ({
  isDropshipped: true,
  state: 'purchase',
  productId: 1n,
  productQty: 3,
  uom: uom(2n, 2),
  ...overrides,
});

const qtyInput = {
  saleProductId: 1n,
  saleUom: uom(1n, 1),
  purchaseLines: [line()],
  digits: 2,
  superQty: -1,
};

describe('computeQtyProcurement (_get_qty_procurement, :42-54)', () => {
  test('dropshipped purchase quantities are summed in the sale UoM', () => {
    // :50-53 uom_id._compute_quantity(product_qty, product_uom_id, HALF-UP).
    expect(computeQtyProcurement(qtyInput)).toBe(6);
  });

  test('the conversion rounds HALF-UP to the product precision', () => {
    expect(
      computeQtyProcurement({
        ...qtyInput,
        saleUom: uom(3n, 3),
        purchaseLines: [line({ productQty: 1, uom: uom(1n, 1) })],
        digits: 2,
      }),
    ).toBe(0.33);
  });

  test('converted lines are summed after rounding', () => {
    expect(
      computeQtyProcurement({
        ...qtyInput,
        purchaseLines: [
          line({ productQty: 1, uom: uom(4n, 1) }),
          line({ productQty: 2, uom: uom(2n, 2) }),
        ],
      }),
    ).toBe(5);
  });

  test('cancelled lines are not summed', () => {
    // :52 filtered(state != 'cancel').
    expect(
      computeQtyProcurement({
        ...qtyInput,
        purchaseLines: [line({ state: 'cancel' }), line({ productQty: 1 })],
      }),
    ).toBe(2);
  });

  test('without a non-cancelled dropshipped line the base quantity is kept', () => {
    // :47 any(pol._is_dropshipped() and pol.state != 'cancel').
    expect(computeQtyProcurement({ ...qtyInput, purchaseLines: [line({ state: 'cancel' })] })).toBe(
      -1,
    );
    expect(
      computeQtyProcurement({ ...qtyInput, purchaseLines: [line({ isDropshipped: false })] }),
    ).toBe(-1);
  });

  test('a purchase line for another product keeps the base quantity', () => {
    // :48 self.product_id == purchase_lines_sudo.product_id.
    expect(
      computeQtyProcurement({
        ...qtyInput,
        purchaseLines: [line(), line({ productId: 2n })],
      }),
    ).toBe(-1);
  });

  test('no purchase line keeps the base quantity', () => {
    expect(computeQtyProcurement({ ...qtyInput, purchaseLines: [] })).toBe(-1);
  });
});

describe('computeProductUpdatable (_compute_product_updatable, :56-61)', () => {
  test('a purchase user cannot edit a line with purchase lines', () => {
    expect(computeProductUpdatable(true, true, 1)).toBe(false);
  });

  test('without purchase lines the base value is kept', () => {
    expect(computeProductUpdatable(true, true, 0)).toBe(true);
  });

  test('without the purchase group the base value is kept', () => {
    expect(computeProductUpdatable(true, false, 3)).toBe(true);
    expect(computeProductUpdatable(false, false, 0)).toBe(false);
  });
});

describe('preparePurchaseServiceOrderValues (_purchase_service_prepare_order_values, :63-72)', () => {
  const candidate = (overrides: Partial<PickingTypeCandidate> = {}): PickingTypeCandidate => ({
    id: 9n,
    companyId: 3n,
    sourceUsage: 'supplier',
    destinationUsage: 'customer',
    sequence: 10,
    ...overrides,
  });

  test('the shipping partner and dropship picking type are set', () => {
    // :70-72.
    expect(preparePurchaseServiceOrderValues({ vendorId: 1n }, 3n, [candidate()], 5n)).toEqual({
      vendorId: 1n,
      destAddressId: 5n,
      pickingTypeId: 9n,
    });
  });

  test('the lowest-sequence picking type is chosen', () => {
    expect(
      preparePurchaseServiceOrderValues(
        {},
        3n,
        [candidate(), candidate({ id: 8n, sequence: 1 })],
        5n,
      ),
    ).toEqual({ destAddressId: 5n, pickingTypeId: 8n });
  });

  test('no dropship operation leaves the values untouched', () => {
    expect(preparePurchaseServiceOrderValues({ vendorId: 1n }, 3n, [], 5n)).toEqual({
      vendorId: 1n,
    });
  });

  test('a missing shipping partner is set as empty', () => {
    // partner_shipping_id.id is False on an empty many2one.
    expect(preparePurchaseServiceOrderValues({}, 3n, [candidate()], null)).toEqual({
      destAddressId: null,
      pickingTypeId: 9n,
    });
  });
});
