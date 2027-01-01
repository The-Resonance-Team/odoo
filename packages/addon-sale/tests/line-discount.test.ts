import { expect, test } from 'bun:test';
import { roundCurrency } from '@odoo/pkg-currency';
import { computeSaleLineDiscount as compute, type SaleLineDiscountInput as Input } from '../index';

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends <Value>() => Value extends Right ? 1 : 2
    ? true
    : false;
const shape: Equal<
  Input,
  {
    readonly discountFeatureEnabled: boolean;
    readonly discountPrecision: number;
    readonly hasProduct: boolean;
    readonly displayType: string | null;
    readonly hasPricelist: boolean;
    readonly hasProductUom: boolean;
    readonly isComboItem: boolean;
    readonly linkedLineDiscount: number;
    readonly showDiscount: boolean;
    readonly pricelistPrice: number;
    readonly pricelistBasePrice: number;
    readonly discount: number;
  }
> = true;
const defaults: Input = Object.freeze({
  discountFeatureEnabled: true,
  discountPrecision: 2,
  hasProduct: true,
  displayType: null,
  hasPricelist: true,
  hasProductUom: true,
  isComboItem: false,
  linkedLineDiscount: -3,
  showDiscount: true,
  pricelistPrice: 80,
  pricelistBasePrice: 100,
  discount: 7,
});
const config = ['discountFeatureEnabled', 'discountPrecision'];
const product = [...config, 'hasProduct', 'displayType'];
const eligible = [...product, 'hasPricelist', 'hasProductUom', 'isComboItem'];
const pricing = [...eligible, 'showDiscount', 'pricelistPrice', 'pricelistBasePrice'];
function forbidden(): never {
  throw new Error('unused property');
}
function observe(patch: Partial<Input>, order: readonly string[], expected: number): void {
  const values = { ...defaults, ...patch };
  const reads: string[] = [];
  const input: Input = Object.defineProperties(
    { ...defaults },
    Object.fromEntries(
      Object.keys(defaults).map((key) => [
        key,
        {
          get() {
            if (order[reads.length] !== key) return forbidden();
            reads.push(key);
            return values[key as keyof Input];
          },
        },
      ]),
    ),
  );
  expect(Object.is(compute(Object.freeze(input)), expected)).toBe(true);
  expect(reads).toEqual(order);
}

test('exact public readonly required shape', () => {
  expect(shape).toBe(true);
});
for (const discount of [0, -0, 7.123456, -8.765432]) {
  test('retain unrounded supplied discount ' + String(discount), () => {
    observe({ hasPricelist: false, discount }, [...product, 'hasPricelist', 'discount'], discount);
    observe(
      { discountFeatureEnabled: false, discount },
      [...product, 'hasPricelist', 'discount'],
      discount,
    );
    observe(
      { hasProductUom: false, discount },
      [...product, 'hasPricelist', 'hasProductUom', 'discount'],
      discount,
    );
  });
}
for (const displayType of [null, '', 'line_section', 'line_note', 'anything']) {
  for (const hasProduct of [false, true]) {
    test('preliminary reset and later override ' + hasProduct + '/' + displayType, () => {
      const prefix = [...config, 'hasProduct', ...(hasProduct ? ['displayType'] : [])];
      const reset = !hasProduct || Boolean(displayType);
      observe(
        { hasProduct, displayType, hasPricelist: false },
        [...prefix, 'hasPricelist', ...(reset ? [] : ['discount'])],
        reset ? 0 : 7,
      );
      const gates = [...prefix, 'hasPricelist', 'hasProductUom', 'isComboItem'];
      observe({ hasProduct, displayType, isComboItem: true }, [...gates, 'linkedLineDiscount'], -3);
      observe(
        { hasProduct, displayType },
        [...gates, 'showDiscount', 'pricelistPrice', 'pricelistBasePrice'],
        20,
      );
    });
  }
}
for (const gate of ['hasPricelist', 'discountFeatureEnabled', 'hasProductUom'] as const) {
  test('reset survives failed ' + gate, () => {
    const order = [...config, 'hasProduct', 'hasPricelist'];
    if (gate === 'hasProductUom') order.push('hasProductUom');
    observe({ hasProduct: false, [gate]: false }, order, 0);
  });
}
for (const linkedLineDiscount of [0, -0, -17.123456, 123.456789]) {
  test('combo unchanged ' + String(linkedLineDiscount), () => {
    observe(
      { isComboItem: true, linkedLineDiscount },
      [...eligible, 'linkedLineDiscount'],
      linkedLineDiscount,
    );
  });
}
test('hidden discount reads no pricing or current values', () => {
  observe({ showDiscount: false }, [...eligible, 'showDiscount'], 0);
});
for (const pricelistBasePrice of [0, -0]) {
  test('both prices read at signed zero base ' + String(pricelistBasePrice), () => {
    observe({ pricelistBasePrice }, pricing, 0);
  });
}
const cases: readonly (readonly [number, number, number, number])[] = [
  [100, 80, 2, 20],
  [100, -80, 2, 180],
  [100, 100, 2, 0],
  [100, 120, 2, 0],
  [-100, -80, 2, 0],
  [-100, -120, 2, -20],
  [-100, 80, 2, 0],
  [-100, -100, 2, 0],
  [100, 0, 2, 100],
  [100, -0, 2, 100],
  [-100, 0, 2, 0],
  [-100, -0, 2, 0],
  [100, 87.655, 2, 12.35],
  [-100, -112.345, 2, -12.35],
  [100, 87.5, 0, 13],
  [-100, -112.5, 0, -13],
  [100, 99.999, 2, 0],
  [-100, -100.001, 2, -0],
  [0.3, 1e-12, 15, 99.99999999966678],
  [100, 80, 20, 20.000000000000018],
  [100, 80, 324, 0],
  [-100, -120, 1000, 0],
  [Number.MAX_VALUE, Number.MAX_VALUE, 2, 0],
  [Number.MIN_VALUE, Number.MIN_VALUE, 2, 0],
];
for (const [pricelistBasePrice, pricelistPrice, discountPrecision, expected] of cases) {
  test(
    'exact price/base/precision ' + [pricelistPrice, pricelistBasePrice, discountPrecision],
    () => {
      observe({ pricelistBasePrice, pricelistPrice, discountPrecision }, pricing, expected);
    },
  );
}
test('subtraction then division then multiplication is observable', () => {
  const base = 0.3;
  const price = 1e-12;
  const sourceOrder = ((base - price) / base) * 100;
  const alternate = (1 - price / base) * 100;
  expect(sourceOrder).not.toBe(alternate);
  expect(roundCurrency(sourceOrder, 1e-15)).toBe(99.99999999966678);
  expect(roundCurrency(alternate, 1e-15)).not.toBe(99.99999999966678);
});
for (const [pricelistBasePrice, pricelistPrice, discountPrecision] of [
  [Number.MAX_VALUE, -Number.MAX_VALUE, 2],
  [Number.MIN_VALUE, -1, 2],
  [100, 80, 309],
]) {
  test(
    'finite inputs propagate primitive overflow ' + [pricelistBasePrice, discountPrecision],
    () => {
      const input = { ...defaults, pricelistBasePrice, pricelistPrice, discountPrecision };
      try {
        compute(input);
      } catch (error) {
        expect(error instanceof Error).toBe(true);
        if (!(error instanceof Error) || !('code' in error)) throw error;
        expect(error.name).toBe('FloatRoundError');
        expect(error.code).toBe('overflow_error');
        return;
      }
      throw new Error('expected primitive overflow');
    },
  );
}
test('factor zero precedes rounding even after arithmetic overflow', () => {
  observe(
    {
      pricelistBasePrice: Number.MAX_VALUE,
      pricelistPrice: -Number.MAX_VALUE,
      discountPrecision: 324,
    },
    pricing,
    0,
  );
});
test('frozen nested inputs repeat without unrelated gates or mutation', () => {
  const nested = Object.freeze({ values: Object.freeze([1, 2]) });
  const input = Object.freeze({
    ...defaults,
    nested,
    get state() {
      return forbidden();
    },
    get isDownpayment() {
      return forbidden();
    },
    get productUomQty() {
      return forbidden();
    },
    get quantity() {
      return forbidden();
    },
    get date() {
      return forbidden();
    },
    get taxes() {
      return forbidden();
    },
    get companyId() {
      return forbidden();
    },
  });
  expect(compute(input)).toBe(20);
  expect(compute(input)).toBe(20);
  expect(input.nested).toBe(nested);
  expect(nested.values).toEqual([1, 2]);
});
