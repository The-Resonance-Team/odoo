import { expect, test } from 'bun:test';
import { NothingToInvoiceError, prepareSaleInvoiceHeader, prepareSaleInvoices } from '../index';
import type { SaleInvoiceHeaderInput, SaleInvoiceSourceLine, SaleInvoicesInput } from '../index';

test('empty selection raises the exact Odoo message unless suppressed or translated', () => {
  expect(prepareSaleInvoices({ orders: [], raiseIfNothingToInvoice: false })).toEqual([]);
  const message = `Cannot create an invoice. No items are available to invoice.

To resolve this issue, please ensure that:
   • The products have been delivered before attempting to invoice them.
   • The invoicing policy of the product is configured correctly.

If you want to invoice based on ordered quantities instead:
   • For consumable or storable products, open the product, go to the 'General Information' tab and change the 'Invoicing Policy' from 'Delivered Quantities' to 'Ordered Quantities'.
   • For services (and other products), change the 'Invoicing Policy' to 'Prepaid/Fixed Price'.
`;
  for (const options of [
    {},
    { nothingToInvoiceMessage: 'Aucune ligne' },
    { nothingToInvoiceMessage: '' },
  ]) {
    try {
      prepareSaleInvoices({ orders: [], ...options });
    } catch (error) {
      if (!(error instanceof NothingToInvoiceError)) throw error;
      expect(error instanceof Error).toBe(true);
      expect(error.message).toBe(options.nothingToInvoiceMessage ?? message);
      continue;
    }
    throw new Error('Expected NothingToInvoiceError');
  }
});

const defaults: SaleInvoiceHeaderInput = {
  name: 'SO',
  clientOrderRef: false,
  note: false,
  reference: 'P',
  partnerInvoiceId: 1,
  partnerShippingId: 2,
  companyId: 1,
  currencyId: 2,
  campaignId: false,
  mediumId: false,
  sourceId: false,
  teamId: false,
  fiscalPositionId: false,
  fallbackFiscalPositionId: false,
  paymentTermId: false,
  preferredPaymentMethodLineId: false,
  userId: false,
  incotermId: false,
  incotermLocation: 'A',
  journalId: false,
  documentTaxMode: 'tax_excluded',
  utmReference: false,
  transactions: Object.freeze([]),
};

function line(
  id: number | string,
  overrides: Partial<SaleInvoiceSourceLine> = {},
): SaleInvoiceSourceLine {
  return Object.freeze({
    id,
    displayType: false,
    isDownpayment: false,
    qtyToInvoice: 1,
    name: 'Item',
    productName: 'Kit',
    productId: 3,
    productType: 'consu',
    productUomId: 1,
    discount: 0,
    priceUnit: 10,
    taxIds: Object.freeze([4]),
    collapsePrices: false,
    collapseComposition: false,
    extraTaxData: false,
    downpaymentAccountIds: Object.freeze([]),
    ...overrides,
  } as const);
}

function order(
  id: number | string,
  header: Partial<SaleInvoiceHeaderInput> = {},
  lines = [line(id)],
) {
  return Object.freeze({
    id,
    digits: 2,
    downpaymentSectionName: 'Deposits',
    lines: Object.freeze(lines),
    header: Object.freeze({ ...defaults, name: `SO${id}`, ...header }),
  });
}

function tx(id: number) {
  return Object.freeze({
    id,
    state: 'pending',
    paymentMoveState: false,
    paymentReconciled: false,
  } as const);
}

test('three orders in two currencies retain the first header, distinct values and stable lines', () => {
  const orders = Object.freeze([
    order(1, {
      name: 'Z',
      clientOrderRef: 'B',
      note: 'First',
      transactions: Object.freeze([tx(7)]),
    }),
    order(2, { currencyId: 10, journalId: 9 }),
    order('1', { name: 'A', clientOrderRef: 'A', journalId: 8, transactions: [tx(8)] }),
  ]);
  const input: SaleInvoicesInput = Object.freeze({ orders });
  const [merged, other] = prepareSaleInvoices(input);
  expect(prepareSaleInvoices(input)).toHaveLength(2);
  expect(merged).toEqual({
    ...prepareSaleInvoiceHeader(orders[0].header),
    ref: 'B, A',
    invoiceOrigin: 'Z, A',
    lines: merged.lines,
  });
  expect('journalId' in merged).toBe(false);
  expect('orderId' in merged).toBe(false);
  expect(merged.lines.map((l) => [l.saleLineIds, l.sequence])).toEqual([
    [[1], 1],
    [['1'], 2],
  ]);
  expect(other.journalId).toBe(9);
  expect(other.lines[0].sequence).toBe(1);
  merged.lines[0].taxIds?.push(8);
  merged.transactionIds.push(9);
  const [fresh] = prepareSaleInvoices(input);
  expect(fresh.lines[0].taxIds).toEqual([4]);
  expect(fresh.transactionIds).toEqual([7]);
});

test('deduplicates refs and origins independently and keeps only unanimous truthy payments', () => {
  for (const [a, b, expected] of [
    ['P', 'P', 'P'],
    ['P', 'Q', false],
    [false, false, false],
    ['', '', false],
    ['P', false, false],
    ['', 'P', false],
  ] as const) {
    const [invoice] = prepareSaleInvoices({
      orders: [
        order(1, { name: 'Z', clientOrderRef: 'R', reference: a }),
        order(2, { name: 'A', clientOrderRef: 'R', reference: b }),
        order(3, { name: 'Z', reference: a }),
      ],
    });
    expect([invoice.ref, invoice.invoiceOrigin, invoice.paymentReference]).toEqual([
      'R, Z',
      'Z, A',
      expected,
    ]);
  }
});

test('truncates joined and singleton refs by code point only on the merge path', () => {
  const prefix = '😀'.repeat(1997);
  const long = prefix + 'abcd';
  const first = order(1, { name: long, reference: '' });
  const [single] = prepareSaleInvoices({ orders: [first] });
  expect([single.ref, single.invoiceOrigin, single.paymentReference]).toEqual([
    prefix + 'abc',
    long,
    false,
  ]);
  const [merged] = prepareSaleInvoices({
    orders: [order(2, { clientOrderRef: prefix }), order(3, { name: '🦊more' })],
  });
  expect(merged.ref).toBe(prefix + ', 🦊');
  const separate = prepareSaleInvoices({
    orders: [first, order(2), order(3, { companyId: 'x' })],
    grouped: true,
  });
  expect(separate.map((i) => [i.ref, i.paymentReference, i.lines[0].sequence])).toEqual([
    [long, '', 0],
    ['SO2', 'P', 1],
    ['SO3', 'P', 2],
  ]);
});

test('sorts by all eight resolved keys and preserves zero-based batch sequences without merges', () => {
  const variants: Partial<SaleInvoiceHeaderInput>[] = [
    { companyId: 2, partnerInvoiceId: 'x' },
    { partnerInvoiceId: 2 },
    { partnerShippingId: 3 },
    { currencyId: 10 },
    { fallbackFiscalPositionId: 1 },
    { incotermId: 1 },
    { incotermLocation: 'A😀' },
    { incotermLocation: 'A\ue000' },
    { documentTaxMode: 'tax_included' },
    {},
  ];
  const result = prepareSaleInvoices({
    orders: variants.map((v, i) => order(i + 1, v)),
    grouped: false,
  });
  expect(result.map((i) => i.lines[0].sequence)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
});

test('throws TypeError only for a deciding mixed key', () => {
  for (const mixed of [
    { companyId: '1' },
    { incotermId: '1' },
    { incotermLocation: false },
  ] as const) {
    try {
      prepareSaleInvoices({ orders: [order(1), order(2, mixed)] });
    } catch (error) {
      expect(error instanceof TypeError).toBe(true);
      continue;
    }
    throw new Error('Expected TypeError');
  }
});

test('skipping orders resequences each invoice including combo and down payment headings', () => {
  const skipped = [
    order('empty', {}, []),
    order('note', { companyId: 'unknown' }, [line(1, { displayType: 'line_note' })]),
    order('zero', {}, [line(1, { qtyToInvoice: 0 })]),
  ];
  expect(() => prepareSaleInvoices({ orders: skipped })).toThrow('No items');
  expect(prepareSaleInvoices({ orders: skipped, raiseIfNothingToInvoice: false })).toEqual([]);
  const orders = [
    ...skipped,
    order(1, {}, [
      line('dp', { isDownpayment: true, extraTaxData: { quantity: 2 } }),
      line(1, { productType: 'combo' }),
    ]),
    order(2, { companyId: 2 }, [line(1, { qtyToInvoice: -3 })]),
  ];
  expect(prepareSaleInvoices({ orders })).toHaveLength(1);
  for (const grouped of [true, false]) {
    const [first, second] = prepareSaleInvoices({ orders, grouped, final: true });
    expect(first.lines.map((l) => [l.sequence, l.name, l.saleLineIds, l.quantity])).toEqual([
      [1, 'Kit x 1', [1], 1],
      [2, 'Deposits', undefined, 0],
      [3, 'Item', ['dp'], -1],
    ]);
    expect(first.lines[2].extraTaxData).toEqual({ quantity: -2 });
    expect([second.lines[0].sequence, second.lines[0].quantity]).toEqual([1, -3]);
  }
});

test('keeps ordinary tax payloads independent across calls for an unknown product type', () => {
  const extraTaxData = Object.freeze({ amounts: Object.freeze([{ value: 5 }]) });
  const orders = [order('x', {}, [line(1, { productType: 'unknown', extraTaxData })])];
  const first = prepareSaleInvoices({ orders })[0].lines[0].extraTaxData;
  const next = prepareSaleInvoices({ orders })[0].lines[0].extraTaxData;
  if (!first || !next) throw new Error('Missing tax data');
  expect(first).toEqual(extraTaxData);
  expect(first.amounts).not.toBe(extraTaxData.amounts);
  expect(first.amounts).not.toBe(next.amounts);
});
