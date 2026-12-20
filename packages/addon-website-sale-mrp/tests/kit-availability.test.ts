import { describe, expect, test } from 'bun:test';

import {
  getUnavailableQuantityFromKits,
  type KitOrderLineRef,
  type KitProductRef,
  type UnavailableQuantityFromKitsInput,
  type UnitOfMeasure,
} from '../index';
import { DOZEN, UNIT, bom, bomLine } from './fixtures';

// Odoo 20 source: odoo-old/addons/website_sale_mrp/models/sale_order.py:11-60.
// The product quantities (Super Kit, Kit, Component A/B, 100 in stock) mirror
// the website_sale_product_availability tour setup.

const DIGITS = 2;
const SK = 1n;
const K = 2n;
const A = 10n;
const B = 11n;
const C = 12n;

const SK_BOM = bom(200n, 2, UNIT, [bomLine(1n, A, 8), bomLine(2n, K, 2), bomLine(3n, C, 1)]);
const K_BOM = bom(201n, 1, UNIT, [bomLine(4n, A, 1), bomLine(5n, B, 5), bomLine(6n, C, 1)]);

const PHANTOM = new Map([
  [SK, SK_BOM],
  [K, K_BOM],
]);
const PRODUCT_UOMS = new Map<bigint, UnitOfMeasure>([
  [SK, UNIT],
  [K, UNIT],
  [A, UNIT],
  [B, UNIT],
  [C, UNIT],
]);
const STORABLE = new Map<bigint, boolean>([
  [SK, true],
  [K, true],
  [A, true],
  [B, true],
  [C, false],
]);
const FREE = new Map<bigint, number>([
  [SK, 20],
  [K, 20],
  [A, 100],
  [B, 100],
  [C, 0],
]);

function product(id: bigint, overrides: Partial<KitProductRef> = {}): KitProductRef {
  return { id, isKit: id === SK || id === K, uom: UNIT, freeQty: FREE.get(id) ?? 0, ...overrides };
}

function orderLine(productId: bigint, productUomQty = 1): KitOrderLineRef {
  const kitBom = productId === SK ? SK_BOM : productId === K ? K_BOM : null;
  return { productId, isKit: kitBom !== null, productUomQty, kitBom };
}

function input(
  productRef: KitProductRef,
  orderLines: readonly KitOrderLineRef[],
  overrides: Partial<UnavailableQuantityFromKitsInput> = {},
): UnavailableQuantityFromKitsInput {
  return {
    product: productRef,
    kitBom: productRef.isKit ? (productRef.id === SK ? SK_BOM : K_BOM) : null,
    orderLines,
    phantomBomsByProduct: PHANTOM,
    productUomByProduct: PRODUCT_UOMS,
    isStorableByProduct: STORABLE,
    freeQtyByProduct: FREE,
    uomDigits: DIGITS,
    ...overrides,
  };
}

describe('getUnavailableQuantityFromKits (sale_order.py:11-60)', () => {
  test('a component in the cart reduces the availability of a kit', () => {
    // Super Kit needs 5 A and 5 B per unit (8 A + 2 Kit x (1 A, 5 B), batch 2).
    // 100 A allows 20 kits, 99 A allows 19: one kit becomes unavailable.
    expect(getUnavailableQuantityFromKits(input(product(SK), [orderLine(A)]))).toBe(1);
  });

  test('a kit line does not influence its own availability', () => {
    // The Kit line is skipped (line.product_id == product, line 43).
    expect(getUnavailableQuantityFromKits(input(product(K), [orderLine(K), orderLine(A)]))).toBe(0);
  });

  test('another kit line consumes the components of the product kit', () => {
    // 1 Super Kit needs 5 A and 5 B; with 1 A already ordered only 19 kits
    // remain buildable (A: 94, B: 19), so 20 - 19 = 1.
    expect(getUnavailableQuantityFromKits(input(product(K), [orderLine(SK), orderLine(A)]))).toBe(
      1,
    );
  });

  test('a kit line makes a component unavailable', () => {
    // Super Kit consumes 10 A per unit / batch 2 = 5, Kit consumes 1.
    expect(getUnavailableQuantityFromKits(input(product(A), [orderLine(SK), orderLine(K)]))).toBe(
      6,
    );
  });

  test('the ordered quantity and BoM batch size scale the consumption', () => {
    // 2 Super Kits: 10 A x 2 / 2 = 10.
    expect(getUnavailableQuantityFromKits(input(product(A), [orderLine(SK, 2)]))).toBe(10);
  });

  test('non-storable components are ignored', () => {
    expect(getUnavailableQuantityFromKits(input(product(K), [orderLine(C, 5)]))).toBe(0);
  });

  test('optional components with a zero quantity are skipped', () => {
    const optionalBom = bom(202n, 1, UNIT, [bomLine(20n, A, 0), bomLine(21n, B, 5)]);
    expect(getUnavailableQuantityFromKits(input(product(K), [], { kitBom: optionalBom }))).toBe(0);
  });

  test('floor division follows Python for a negative ratio', () => {
    // (3 - 10) // 5 = -2 in Python (floor), not -1 (truncation); 20 - -2 = 22.
    const free = new Map(FREE).set(A, 3);
    expect(
      getUnavailableQuantityFromKits(
        input(product(SK), [orderLine(A, 10)], { freeQtyByProduct: free }),
      ),
    ).toBe(22);
  });

  test('a component UoM different from the product UoM is converted without rounding', () => {
    // One kit needs 1 Dozen = 12 A; 24 A allow 2 kits, 23 A only 1.
    const uomBom = bom(203n, 1, UNIT, [bomLine(30n, A, 1, DOZEN)]);
    const free = new Map(FREE).set(A, 24);
    expect(
      getUnavailableQuantityFromKits(
        input(product(SK, { freeQty: 5 }), [orderLine(A)], {
          kitBom: uomBom,
          freeQtyByProduct: free,
        }),
      ),
    ).toBe(4);
  });

  test('a product that is not a kit only pays for kit lines', () => {
    expect(getUnavailableQuantityFromKits(input(product(A), []))).toBe(0);
  });

  test('a kit with no tracked storable components has no adjustment', () => {
    const consumableBom = bom(204n, 1, UNIT, [bomLine(40n, C, 1)]);
    expect(
      getUnavailableQuantityFromKits(
        input(product(SK, { freeQty: 7 }), [orderLine(C, 3)], { kitBom: consumableBom }),
      ),
    ).toBe(0);
  });

  test('a null kit BoM behaves like an empty recordset', () => {
    expect(getUnavailableQuantityFromKits(input(product(SK), [], { kitBom: null }))).toBe(0);
  });

  test('the kit explosion tracks nested phantom components, not the sub-kit', () => {
    // Outer kit = 1 Kit; A free 3, K free 0, 1 A ordered.
    // Nested: qty/kit A = 1 -> max kits min(5, (3-1)//1) = 2 -> 5 - 2 = 3.
    // Without the nested explosion K itself would cap it at 0 -> 5.
    const outerBom = bom(205n, 1, UNIT, [bomLine(50n, K, 1)]);
    const free = new Map(FREE).set(A, 3).set(K, 0);
    expect(
      getUnavailableQuantityFromKits(
        input(product(SK, { freeQty: 5 }), [orderLine(A)], {
          kitBom: outerBom,
          freeQtyByProduct: free,
        }),
      ),
    ).toBe(3);
  });
});
