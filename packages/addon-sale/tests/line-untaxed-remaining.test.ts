import { expect, test } from 'bun:test';
import { isPriceIncluded, type TaxInput } from '@odoo/pkg-tax';
import type { RateRow } from '@odoo/pkg-currency';
import {
  computeSaleLineUntaxedToInvoice as compute,
  type SaleLineUntaxedToInvoiceInput as Input,
  type SaleUntaxedInvoiceLine as Link,
  type SaleUntaxedTaxContext as Taxes,
} from '../index';
const currencyId = 9007199254740992n;
const foreign = 9007199254740993n;
const rootCompanyId = 9007199254740995n;
const today = '2027-01-01';
const past = '2026-06-01';
const plain: Taxes = Object.freeze({
  hasPriceIncluded: false,
  get computation(): Taxes['computation'] {
    throw new Error('unused tax context');
  },
});
const input = (extra: Partial<Input> = {}): Input => ({
  state: 'sale',
  invoicePolicy: 'order',
  productUomQty: 2,
  qtyDelivered: 3,
  priceUnit: 100,
  discount: 0,
  untaxedAmountInvoiced: 0,
  taxes: plain,
  currencyId,
  rootCompanyId,
  currencyRates: [],
  today,
  invoiceLines: [],
  ...extra,
});
const link = (extra: Partial<Link> = {}): Link => ({
  discount: 1,
  priceUnit: 10,
  quantity: 1,
  currencyId,
  date: today,
  invoiceDate: today,
  taxes: plain,
  ...extra,
});
const tax = (extra: Partial<TaxInput> = {}): TaxInput => ({
  id: 1,
  sequence: 1,
  amount: 10,
  amountType: 'percent',
  includeBaseAmount: false,
  priceIncludeOverride: 'tax_included',
  ...extra,
});
const included = (taxes: Taxes['computation']['taxes'], precisionRounding = 0.01): Taxes => ({
  hasPriceIncluded: true,
  computation: { taxes, precisionRounding, roundingMethod: 'round_per_line' },
});
const fixed = included([tax({ amountType: 'fixed', amount: 5 })]);
const rates: readonly RateRow[] = Object.freeze([
  Object.freeze({ currency: foreign, company: rootCompanyId, day: '2026-01-01', rate: 1 }),
  Object.freeze({ currency: currencyId, company: rootCompanyId, day: '2026-01-01', rate: 2 }),
  Object.freeze({ currency: currencyId, company: rootCompanyId, day: '2026-12-01', rate: 4 }),
]);
const run = (extra: Partial<Input>): number => compute(input(extra));
function forbidden(): never {
  throw new Error('unrelated input read');
}
for (const state of ['draft', 'sent', 'cancel', 'done', '']) {
  test('inactive early exit: ' + state, () => {
    const inactive = new Proxy(input({ state }), {
      get(target, key) {
        return key === 'state' ? target.state : forbidden();
      },
    });
    expect(Object.is(compute(inactive), 0)).toBe(true);
  });
}
for (const [invoicePolicy, expected] of [
  ['order', 200],
  ['delivery', 300],
  ['unknown', 200],
] as const) {
  test('selects only the used quantity: ' + invoicePolicy, () => {
    const quantity = input({ invoicePolicy });
    Object.defineProperty(
      quantity,
      invoicePolicy === 'delivery' ? 'productUomQty' : 'qtyDelivered',
      { get: forbidden },
    );
    expect(compute(quantity)).toBe(expected);
  });
}
const arithmetic: readonly (readonly [string, Partial<Input>, number])[] = [
  ['negative quantity', { productUomQty: -2 }, -200],
  ['zero quantity', { productUomQty: 0 }, 0],
  ['negative zero quantity', { productUomQty: -0 }, -0],
  ['fractional quantity and price', { productUomQty: 0.5, priceUnit: 0.01 }, 0.005],
  ['negative price', { priceUnit: -3 }, -6],
  ['zero price', { priceUnit: 0 }, 0],
  ['negative zero price', { priceUnit: -0 }, -0],
  ['normal discount', { discount: 25 }, 150],
  ['negative discount', { discount: -25 }, 250],
  ['over 100 discount', { discount: 150 }, -100],
  ['full discount', { discount: 100 }, 0],
  ['negative zero discount', { discount: -0 }, 200],
  ['discount operation order', { priceUnit: 0.1, discount: 10, productUomQty: 3 }, 0.27],
  ['same-discount negative balance', { untaxedAmountInvoiced: 250 }, -50],
  ['same-discount signed zero', { priceUnit: -0, untaxedAmountInvoiced: 0 }, -0],
  ['no finite guard on overflow', { priceUnit: Number.MAX_VALUE }, Infinity],
  ['same currency raw', { invoiceLines: [link({ priceUnit: 0.005 })] }, 199.995],
  [
    'bigint accounting-date rate',
    { currencyRates: rates, invoiceLines: [link({ currencyId: foreign, date: past })] },
    180,
  ],
  [
    'null date uses today rate',
    {
      currencyRates: rates,
      invoiceLines: [link({ currencyId: foreign, date: null, invoiceDate: past })],
    },
    160,
  ],
  [
    'invoice fixed tax quantity one',
    {
      currencyRates: rates,
      invoiceLines: [link({ currencyId: foreign, date: past, quantity: 3, taxes: fixed })],
    },
    145,
  ],
  [
    'invoice default-company precision',
    {
      taxes: included([], 0.01),
      invoiceLines: [link({ priceUnit: 0.555, taxes: included([], 0.1) })],
    },
    199.4,
  ],
];
for (const [name, extra, expected] of arithmetic) {
  test(name, () => expect(Object.is(run(extra), expected)).toBe(true));
}
test('same discount reads no invoice amounts, dates, taxes, currency or rates', () => {
  const same = new Proxy(link({ discount: 0 }), {
    get(target, key) {
      return key === 'discount' ? target.discount : forbidden();
    },
  });
  const value = input({ invoiceLines: [same], untaxedAmountInvoiced: 250 });
  for (const key of ['currencyId', 'rootCompanyId', 'currencyRates', 'today']) {
    Object.defineProperty(value, key, { get: forbidden });
  }
  expect(compute(value)).toBe(-50);
});
const group = included([{ id: 2, sequence: 1, amountType: 'group', children: [tax()] }]);
const bypass = { ...group, hasPriceIncluded: false };
const taxCases: readonly (readonly [string, Taxes, number, number, number])[] = [
  ['percent', included([tax()]), 110, 2, 200],
  ['fixed', fixed, 105, 2, 200],
  ['group', group, 110, 2, 200],
  ['raw false ignores included child', bypass, 110, 2, 220],
  ['raw true triggers even empty taxes', included([]), 0.005, 1, 0.01],
];
for (const [name, taxes, priceUnit, productUomQty, expected] of taxCases) {
  test('sale tax context: ' + name, () => {
    expect(run({ taxes, priceUnit, productUomQty })).toBe(expected);
  });
}
test('sale discount is reduced before extracting included tax', () => {
  expect(run({ priceUnit: 220, discount: 50, taxes: included([tax()]) })).toBe(200);
});
test('raw include true still invokes tax for negative-factor reverse charge', () => {
  const reverse = tax({
    repartitionLines: [
      { id: 1, documentType: 'invoice', repartitionType: 'base', factorPercent: 100 },
      { id: 2, documentType: 'invoice', repartitionType: 'tax', factorPercent: 100 },
      { id: 3, documentType: 'invoice', repartitionType: 'tax', factorPercent: -100 },
    ],
  });
  expect(isPriceIncluded(reverse)).toBe(false);
  expect(run({ priceUnit: 0.005, productUomQty: 1, taxes: included([reverse]) })).toBe(0.01);
});
test('caller force-price-include special mode is retained', () => {
  const taxes = included([tax()]);
  expect(
    run({
      taxes: { ...taxes, computation: { ...taxes.computation, specialMode: 'total_excluded' } },
    }),
  ).toBe(200);
});
for (const [priceUnit, expected] of [
  [50, 150],
  [200, 0],
  [250, 0],
  [-10, 210],
  [0, 200],
] as const) {
  test('mismatch clamp with linked price ' + priceUnit, () => {
    expect(run({ invoiceLines: [link({ priceUnit })], untaxedAmountInvoiced: 999 })).toBe(expected);
  });
}
test('mismatch clamp preserves negative zero, unlike Math.max', () => {
  expect(Object.is(run({ priceUnit: -0, invoiceLines: [link({ priceUnit: -0 })] }), -0)).toBe(true);
});
test('ANY strict mismatch aggregates ALL links without applying invoice discounts', () => {
  expect(
    run({
      invoiceLines: [link({ discount: 0, priceUnit: 30 }), link({ discount: 150, priceUnit: 20 })],
    }),
  ).toBe(150);
});
for (const [prices, expected] of [
  [[1e16, 1, -1e16], 200],
  [[1e16, -1e16, 1], 199],
] as const) {
  test('relation-order ordinary sum: ' + prices.join(','), () => {
    expect(run({ invoiceLines: prices.map((priceUnit) => link({ priceUnit })) })).toBe(expected);
  });
}
test('unrounded converted unit precedes quantity multiplication', () => {
  const currencyRates = [
    { currency: foreign, company: rootCompanyId, day: today, rate: 0.1 },
    { currency: currencyId, company: rootCompanyId, day: today, rate: 1.9 },
  ];
  expect(
    run({
      priceUnit: 1,
      productUomQty: 1,
      currencyRates,
      invoiceLines: [link({ currencyId: foreign, priceUnit: 0.1, quantity: 0.1 })],
    }),
  ).toBe(0.8099999999999999);
});
test('conversion errors precede quantity reads', () => {
  const value = link({ currencyId: foreign });
  Object.defineProperty(value, 'quantity', { get: forbidden });
  expect(() => run({ currencyRates: [rates[0]!, rates[0]!], invoiceLines: [value] })).toThrow(
    'duplicate rate',
  );
});
for (const [quantity, expected] of [
  [-2, 220],
  [0, 200],
  [-0, 200],
  [0.5, 195],
] as const) {
  test('linked quantity ' + quantity, () => {
    expect(run({ invoiceLines: [link({ quantity })] })).toBe(expected);
  });
}
const cutoffs: readonly (readonly [string | null | undefined, string | null, number])[] = [
  [past, past, 190],
  [past, '2026-05-31', 190],
  [past, '2026-06-02', 193],
  [past, null, 193],
  [undefined, null, 190],
  [null, null, 190],
  ['', null, 190],
];
for (const [accrualEntryDate, invoiceDate, expected] of cutoffs) {
  test('cutoff ' + accrualEntryDate + ' linked invoice day ' + invoiceDate, () => {
    expect(
      run({
        accrualEntryDate,
        untaxedAmountInvoiced: 7,
        invoiceLines: [link({ invoiceDate, date: '2030-01-01' })],
      }),
    ).toBe(expected);
  });
}
test('removed mismatches leave the retained same-discount subtraction branch', () => {
  expect(
    run({
      accrualEntryDate: past,
      untaxedAmountInvoiced: 250,
      invoiceLines: [link({ discount: 0, invoiceDate: past }), link({ invoiceDate: today })],
    }),
  ).toBe(-50);
});
test('nested frozen inputs are unchanged and repeated calls are deterministic', () => {
  const taxes: Taxes = Object.freeze({
    hasPriceIncluded: true,
    computation: Object.freeze({
      taxes: Object.freeze([Object.freeze(tax())]),
      roundingMethod: 'round_per_line',
      precisionRounding: 0.01,
    }),
  });
  const invoiceLines = Object.freeze([Object.freeze(link({ priceUnit: 11, taxes }))]);
  const value = Object.freeze(input({ taxes, currencyRates: rates, invoiceLines }));
  for (let iteration = 0; iteration < 5; iteration += 1) expect(compute(value)).toBe(171.82);
  expect(value.invoiceLines).toBe(invoiceLines);
  expect(value.taxes).toBe(taxes);
  expect(value.currencyRates).toBe(rates);
});
