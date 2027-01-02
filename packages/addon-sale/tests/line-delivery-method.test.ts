import { expect, test } from 'bun:test';
import {
  computeSaleLineQtyDeliveredMethod as compute,
  type SaleLineQtyDeliveredMethodInput as Input,
} from '../index';

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends <Value>() => Value extends Right ? 1 : 2
    ? true
    : false;
const exactShape: Equal<
  Input,
  {
    readonly isExpense: boolean;
    readonly hasProduct: boolean;
    readonly productType: string | false;
    readonly serviceType: string | false;
    readonly consuDeliveryMethod: string | false;
    readonly reinvoicePolicy: string | false;
  }
> = true;
const base: Input = {
  isExpense: false,
  hasProduct: true,
  productType: 'consu',
  serviceType: 'manual',
  consuDeliveryMethod: 'manual',
  reinvoicePolicy: 'no',
};
const codes: readonly (string | false)[] = [
  'manual',
  'analytic',
  'stock_move',
  'timesheet',
  'milestones',
  'custom_extension',
  false,
];
const policies: readonly (string | false)[] = ['no', 'cost', 'sales_price', false, 'custom_policy'];
const productTypes: readonly (string | false)[] = [
  'service',
  'consu',
  'combo',
  false,
  'custom_type',
];

test('public required readonly shape and exact return type', () => {
  const exactReturn: Equal<ReturnType<typeof compute>, string | false> = true;
  expect(exactShape).toBe(true);
  expect(exactReturn).toBe(true);
});

for (const productType of productTypes) {
  test('frozen repeated branch matrix: ' + String(productType), () => {
    for (const isExpense of [false, true]) {
      for (const hasProduct of [false, true]) {
        for (const code of codes) {
          for (const reinvoicePolicy of policies) {
            const input = Object.freeze({
              isExpense,
              hasProduct,
              productType,
              serviceType: code,
              consuDeliveryMethod: code,
              reinvoicePolicy,
            });
            const before = { ...input };
            const candidate = isExpense
              ? 'analytic'
              : productType === 'service' || productType === 'consu'
                ? code
                : 'manual';
            const expected =
              candidate === 'manual' && hasProduct && reinvoicePolicy !== 'no'
                ? 'analytic'
                : candidate;
            expect(compute(input)).toBe(expected);
            expect(compute(input)).toBe(expected);
            expect(input).toEqual(before);
            expect(Object.isFrozen(input)).toBe(true);
          }
        }
      }
    }
  });
}

type ReadCase = readonly [string, Input, readonly (keyof Input)[], string | false];
const readCases: readonly ReadCase[] = [
  ['expense', { ...base, isExpense: true }, ['isExpense'], 'analytic'],
  [
    'service false',
    { ...base, productType: 'service', serviceType: false },
    ['isExpense', 'productType', 'serviceType'],
    false,
  ],
  [
    'service extension',
    { ...base, productType: 'service', serviceType: 'timesheet' },
    ['isExpense', 'productType', 'serviceType'],
    'timesheet',
  ],
  [
    'service manual',
    { ...base, productType: 'service' },
    ['isExpense', 'productType', 'serviceType', 'hasProduct', 'reinvoicePolicy'],
    'manual',
  ],
  [
    'consu false',
    { ...base, consuDeliveryMethod: false },
    ['isExpense', 'productType', 'productType', 'consuDeliveryMethod'],
    false,
  ],
  [
    'stock hook',
    { ...base, consuDeliveryMethod: 'stock_move', reinvoicePolicy: 'cost' },
    ['isExpense', 'productType', 'productType', 'consuDeliveryMethod'],
    'stock_move',
  ],
  [
    'base hook manual',
    base,
    [
      'isExpense',
      'productType',
      'productType',
      'consuDeliveryMethod',
      'hasProduct',
      'reinvoicePolicy',
    ],
    'manual',
  ],
  [
    'missing product',
    { ...base, productType: false, hasProduct: false },
    ['isExpense', 'productType', 'productType', 'hasProduct'],
    'manual',
  ],
  [
    'other type with false policy',
    { ...base, productType: 'combo', reinvoicePolicy: false },
    ['isExpense', 'productType', 'productType', 'hasProduct', 'reinvoicePolicy'],
    'analytic',
  ],
];
const keys: readonly (keyof Input)[] = [
  'isExpense',
  'hasProduct',
  'productType',
  'serviceType',
  'consuDeliveryMethod',
  'reinvoicePolicy',
];

for (const [name, values, expectedReads, expected] of readCases) {
  test(name + ' exact lazy normalized reads, frozen and repeated', () => {
    const reads: (keyof Input)[] = [];
    const input = { ...values };
    for (const key of keys) {
      Object.defineProperty(input, key, {
        get() {
          reads.push(key);
          if (!expectedReads.includes(key)) throw new Error('skipped ' + key);
          return values[key];
        },
      });
    }
    Object.freeze(input);
    expect(compute(input)).toBe(expected);
    expect(reads).toEqual(expectedReads);
    reads.length = 0;
    expect(compute(input)).toBe(expected);
    expect(reads).toEqual(expectedReads);
  });

  for (const key of new Set(expectedReads)) {
    test(name + ' evaluated getter preserves Error identity: ' + key, () => {
      const error = new Error(name + ':' + key);
      const input = { ...values };
      Object.defineProperty(input, key, {
        get() {
          throw error;
        },
      });
      Object.freeze(input);
      for (const call of [1, 2]) {
        let caught: unknown = 'not thrown on call ' + call;
        try {
          compute(input);
        } catch (thrown) {
          caught = thrown;
        }
        expect(caught).toBe(error);
      }
    });
  }
}

test('second product type read is not replaced with a cached first read', () => {
  let count = 0;
  const input = Object.freeze({
    ...base,
    get productType() {
      return ++count % 2 === 1 ? 'other' : 'consu';
    },
    consuDeliveryMethod: 'custom_hook',
  });
  expect(compute(input)).toBe('custom_hook');
  expect(compute(input)).toBe('custom_hook');
  expect(count).toBe(4);
});

test('second product type getter error stays identical', () => {
  const error = new Error('second type read');
  let reads = 0;
  const input = Object.freeze({
    ...base,
    get productType() {
      if (++reads % 2 === 0) throw error;
      return 'other';
    },
  });
  for (const call of [1, 2]) {
    let caught: unknown = call;
    try {
      compute(input);
    } catch (thrown) {
      caught = thrown;
    }
    expect(caught).toBe(error);
  }
  expect(reads).toBe(4);
});

test('manual starts fresh; no prior method, stored value or nested mutation', () => {
  const nested = Object.freeze({ values: Object.freeze(['stock_move']) });
  const input = Object.freeze({
    ...base,
    productType: 'other',
    nested,
    get qtyDeliveredMethod(): never {
      throw new Error('stored method');
    },
  });
  expect(compute(input)).toBe('manual');
  expect(compute(Object.freeze({ ...base, isExpense: true }))).toBe('analytic');
  expect(compute(input)).toBe('manual');
  expect(input.nested).toBe(nested);
  expect(nested.values).toEqual(['stock_move']);
});
