import { expect, test } from 'bun:test';
import { prepareSaleInvoiceLines } from '../index';
import type { SaleInvoiceDraft, SaleInvoiceLinesInput, SaleInvoiceSourceLine } from '../index';

function line(
  id: SaleInvoiceSourceLine['id'],
  overrides: Partial<SaleInvoiceSourceLine> = {},
): SaleInvoiceSourceLine {
  return Object.freeze({
    id,
    displayType: false,
    isDownpayment: false,
    qtyToInvoice: 2,
    name: 'Custom',
    productName: 'Kit',
    productId: 3,
    productType: 'consu',
    productUomId: 'u',
    discount: -5,
    priceUnit: -12.5,
    taxIds: Object.freeze([7, '7']),
    collapsePrices: true,
    collapseComposition: false,
    extraTaxData: false,
    downpaymentAccountIds: [],
    ...overrides,
  } as const);
}

function order(id: SaleInvoiceDraft['orderId'], ...lines: SaleInvoiceSourceLine[]) {
  return Object.freeze({
    id,
    lines: Object.freeze(lines),
    digits: 2,
    downpaymentSectionName: 'Acomptes',
  });
}

const note = line('n', { displayType: 'line_note', qtyToInvoice: 0 });

test('skips empty, display-only and rounded-away selections; final keeps signed quantities', () => {
  const input: SaleInvoiceLinesInput = {
    orders: [
      order(1),
      order(2, note),
      order(3, line(1, { qtyToInvoice: 0.004 })),
      order(4, line('4', { qtyToInvoice: -2.5, displayType: null })),
    ],
  };
  expect(prepareSaleInvoiceLines(input)).toEqual([]);
  expect(prepareSaleInvoiceLines({ ...input, final: true })).toEqual([
    {
      orderId: 4,
      lines: [
        {
          sequence: 0,
          displayType: 'product',
          name: 'Custom',
          productId: 3,
          productUomId: 'u',
          quantity: -2.5,
          discount: -5,
          priceUnit: -12.5,
          taxIds: [7, '7'],
          saleLineIds: ['4'],
          isDownpayment: false,
          extraTaxData: false,
          collapsePrices: true,
          collapseComposition: false,
        },
      ],
    },
  ]);
});

test('retains display rows and distinct numeric and string links across orders', () => {
  const data = Object.freeze({ quantity: 3 });
  const orders = Object.freeze([
    order(
      1,
      line(1, { displayType: 'line_section', qtyToInvoice: 0 }),
      note,
      line('1', { extraTaxData: data, downpaymentAccountIds: [9] }),
    ),
    order(2, note),
    order('1', line(1)),
  ]);
  const drafts = prepareSaleInvoiceLines(Object.freeze({ orders }));
  expect(drafts.map((d) => d.orderId)).toEqual([1, '1']);
  expect(
    drafts.flatMap((d) =>
      d.lines.map((l) => [l.sequence, l.displayType, l.saleLineIds, l.quantity]),
    ),
  ).toEqual([
    [0, 'line_section', [1], 0],
    [1, 'line_note', ['n'], 0],
    [2, 'product', ['1'], 2],
    [3, 'product', [1], 2],
  ]);
  const [section, comment, product] = drafts[0]!.lines;
  expect(section?.accountId).toBe(false);
  expect(comment?.accountId).toBe(false);
  expect(Object.hasOwn(product, 'accountId')).toBe(false);
  expect(product?.extraTaxData).toEqual({ quantity: 3 });
  expect(product?.taxIds).not.toBe(orders[0]!.lines[2]!.taxIds);
});

const deposit = {
  isDownpayment: true,
  downpaymentAccountIds: Object.freeze([false, 0, '9', 9] as const),
};

test('ordinary invoices insert one heading per order and distinguish absent links from missing accounts', () => {
  const drafts = prepareSaleInvoiceLines({
    orders: [
      order(
        1,
        line(1, deposit),
        line(2),
        line(3, { ...deposit, downpaymentAccountIds: [false], extraTaxData: {} }),
        line(4, { ...deposit, displayType: 'line_note', extraTaxData: null }),
      ),
      order(2, line(1, { isDownpayment: true })),
    ],
  });
  const [product, heading, first, second, display, next, last] = drafts.flatMap((d) => d.lines);
  expect(product?.saleLineIds).toEqual([2]);
  expect(heading).toEqual({
    sequence: 1,
    displayType: 'line_section',
    name: 'Acomptes',
    productId: false,
    productUomId: false,
    quantity: 0,
    discount: 0,
    priceUnit: 0,
    accountId: false,
  });
  expect(
    [first, second, display].map((l) => [
      l.sequence,
      l.quantity,
      l.accountId,
      l.extraTaxData,
      l.isDownpayment,
    ]),
  ).toEqual([
    [2, -1, 0, null, true],
    [3, -1, false, null, true],
    [4, -1, false, null, true],
  ]);
  expect(next).toEqual({ ...heading, sequence: 5 });
  expect(last?.sequence).toBe(6);
  expect(Object.hasOwn(last, 'accountId')).toBe(false);
});

test('final deposit reverses only manual quantities and amounts on an independent deep copy', () => {
  const untouched = Object.freeze([Object.freeze({ quantity: 5 })]);
  const extraTaxData = Object.freeze({
    quantity: -2,
    manual_total_excluded_currency: 8,
    manual_total_excluded: -7,
    price_unit: 12,
    untouched,
    manual_tax_amounts: Object.freeze({
      a: Object.freeze({
        base_amount: 3,
        tax_amount: -2,
        base_amount_currency: -4,
        tax_amount_currency: 6,
        rate: 9,
      }),
      b: Object.freeze({ base_amount: 0, tax_amount: 4 }),
    }),
  });
  const orders = [order(1, line(1, { ...deposit, qtyToInvoice: -3, extraTaxData }))];
  expect(prepareSaleInvoiceLines({ orders })).toEqual([]);
  const result = prepareSaleInvoiceLines({ orders, final: true })[0]!.lines[1]!;
  expect(result.quantity).toBe(-1);
  expect(result.extraTaxData).toEqual({
    quantity: 2,
    manual_total_excluded_currency: -8,
    manual_total_excluded: 7,
    price_unit: 12,
    untouched: [{ quantity: 5 }],
    manual_tax_amounts: {
      a: {
        base_amount: -3,
        tax_amount: 2,
        base_amount_currency: 4,
        tax_amount_currency: -6,
        rate: 9,
      },
      b: { base_amount: 0, tax_amount: -4 },
    },
  });
  expect(result.extraTaxData && result.extraTaxData.untouched).not.toBe(untouched);
});

test('combo sections use the product name and Python quantity spelling with only combo fields', () => {
  const orders = [
    order(
      1,
      ...[2, -1.25, 0.0001, 0.00001, -1.2e-7, 1e21].map((qtyToInvoice, id) =>
        line(id, { productType: 'combo', qtyToInvoice, extraTaxData: { quantity: 1 } }),
      ),
    ),
  ];
  const lines = prepareSaleInvoiceLines({ orders: [{ ...orders[0]!, digits: 9 }], final: true })[0]!
    .lines;
  expect(lines.map((l) => l.name)).toEqual([
    'Kit x 2',
    'Kit x -1.25',
    'Kit x 0.0001',
    'Kit x 1e-05',
    'Kit x -1.2e-07',
    'Kit x 1000000000000000000000',
  ]);
  expect(lines[0]).toEqual({
    sequence: 0,
    displayType: 'line_section',
    name: 'Kit x 2',
    productUomId: 'u',
    quantity: 2,
    saleLineIds: [0],
    collapsePrices: true,
    collapseComposition: false,
  });
});

test('combo deposit label precedes quantity and tax overrides, without an account', () => {
  const orders = [
    order(
      1,
      line(5, {
        ...deposit,
        productType: 'combo',
        qtyToInvoice: 3.5,
        extraTaxData: { quantity: 4 },
      }),
    ),
  ];
  expect(prepareSaleInvoiceLines({ orders })[0]!.lines[1]).toEqual({
    sequence: 1,
    displayType: 'line_section',
    name: 'Kit x 3.5',
    productUomId: 'u',
    quantity: -1,
    saleLineIds: [5],
    collapsePrices: true,
    collapseComposition: false,
    extraTaxData: { quantity: -4 },
  });
});
