import { expect, test } from 'bun:test';
import { prepareSaleInvoiceHeader, prepareSaleInvoiceLines } from '../index';
import type { SaleInvoiceHeader, SaleInvoiceHeaderInput, SaleInvoiceTransaction } from '../index';

function tx(
  id: number | string,
  state: string,
  paymentMoveState: string | false,
  paymentReconciled: boolean,
): SaleInvoiceTransaction {
  return Object.freeze({ id, state, paymentMoveState, paymentReconciled });
}

const order: SaleInvoiceHeaderInput = Object.freeze({
  name: 'SO42',
  clientOrderRef: ' PO 7 ',
  note: ' <p>Terms</p> ',
  reference: ' PAY ',
  partnerInvoiceId: 9,
  partnerShippingId: '9',
  companyId: 2,
  currencyId: 'USD',
  campaignId: 3,
  mediumId: '4',
  sourceId: 5,
  teamId: 6,
  fiscalPositionId: 'explicit',
  fallbackFiscalPositionId: 12,
  paymentTermId: 13,
  preferredPaymentMethodLineId: '14',
  userId: 15,
  incotermId: '16',
  incotermLocation: ' Port ',
  journalId: 17,
  documentTaxMode: 'tax_included',
  utmReference: Object.freeze({ model: 'utm.source', id: '007' }),
  transactions: Object.freeze([
    tx('7', 'done', 'posted', false),
    tx(7, 'pending', false, false),
    tx(1, 'authorized', 'draft', true),
  ]),
} as const);

function expectHeader(actual: SaleInvoiceHeader, expected: SaleInvoiceHeader) {
  expect(Object.keys(actual).sort()).toEqual(Object.keys(expected).sort());
  expect(actual).toEqual(expected);
}

test('maps one order to exactly the base invoice fields in relation order', () => {
  expectHeader(prepareSaleInvoiceHeader(order), {
    ref: ' PO 7 ',
    moveType: 'out_invoice',
    narration: ' <p>Terms</p> ',
    currencyId: 'USD',
    campaignId: 3,
    mediumId: '4',
    sourceId: 5,
    utmReference: 'utm.source,007',
    teamId: 6,
    partnerId: 9,
    partnerShippingId: '9',
    fiscalPositionId: 'explicit',
    invoiceOrigin: 'SO42',
    invoicePaymentTermId: 13,
    preferredPaymentMethodLineId: '14',
    invoiceUserId: 15,
    paymentReference: ' PAY ',
    transactionIds: ['7', 7, 1],
    companyId: 2,
    lines: [],
    userId: 15,
    invoiceIncotermId: '16',
    incotermLocation: ' Port ',
    documentTaxMode: 'tax_included',
    journalId: 17,
  });
});

test('keeps false fields, uses the order name and omits a missing journal', () => {
  const header = prepareSaleInvoiceHeader({
    ...order,
    clientOrderRef: false,
    note: false,
    reference: false,
    currencyId: false,
    campaignId: false,
    mediumId: false,
    sourceId: false,
    teamId: false,
    utmReference: false,
    fiscalPositionId: false,
    fallbackFiscalPositionId: false,
    paymentTermId: false,
    preferredPaymentMethodLineId: false,
    userId: false,
    incotermId: false,
    incotermLocation: false,
    journalId: false,
    documentTaxMode: 'tax_excluded',
    transactions: [],
  });
  expect('journalId' in header).toBe(false);
  expectHeader(header, {
    ref: 'SO42',
    moveType: 'out_invoice',
    narration: false,
    currencyId: false,
    campaignId: false,
    mediumId: false,
    sourceId: false,
    utmReference: false,
    teamId: false,
    partnerId: 9,
    partnerShippingId: '9',
    fiscalPositionId: false,
    invoiceOrigin: 'SO42',
    invoicePaymentTermId: false,
    preferredPaymentMethodLineId: false,
    invoiceUserId: false,
    paymentReference: false,
    transactionIds: [],
    companyId: 2,
    lines: [],
    userId: false,
    invoiceIncotermId: false,
    incotermLocation: false,
    documentTaxMode: 'tax_excluded',
  });
});

test('only the customer reference falls back on empty text and whitespace is significant', () => {
  const header = prepareSaleInvoiceHeader({
    ...order,
    clientOrderRef: '',
    note: '',
    reference: '',
    utmReference: { model: 'utm.medium', id: 42 },
    fiscalPositionId: false,
    journalId: '17',
  });
  expect(header.ref).toBe('SO42');
  expect(header.narration).toBe('');
  expect(header.paymentReference).toBe('');
  expect(header.utmReference).toBe('utm.medium,42');
  expect(header.fiscalPositionId).toBe(12);
  expect(header.journalId).toBe('17');
  expect(prepareSaleInvoiceHeader({ ...order, clientOrderRef: '  ' }).ref).toBe('  ');
});

test('only done transactions depend on posting and reconciliation', () => {
  for (const move of [false, 'draft', 'cancel', 'posted'] as const) {
    for (const reconciled of [false, true]) {
      const transactions = [
        'pending',
        'done',
        'draft',
        'cancel',
        'authorized',
        'error',
        'unknown',
      ].map((state) => tx(state, state, move, reconciled));
      const { transactionIds } = prepareSaleInvoiceHeader({ ...order, transactions });
      expect(transactionIds).toEqual(
        move === 'posted' && !reconciled
          ? ['pending', 'done', 'authorized']
          : ['pending', 'authorized'],
      );
    }
  }
  expect(
    prepareSaleInvoiceHeader({ ...order, transactions: [tx(3, 'done', 'posted', true)] })
      .transactionIds,
  ).toEqual([]);
});

test('accepts Wave 109 lines without sharing arrays between headers or mutating the order', () => {
  const first: SaleInvoiceHeader = prepareSaleInvoiceHeader(order);
  const second = prepareSaleInvoiceHeader(order);
  const [draft] = prepareSaleInvoiceLines({
    orders: [
      {
        id: 'SO42',
        digits: 2,
        downpaymentSectionName: 'Deposits',
        lines: [
          {
            id: 8,
            displayType: false,
            isDownpayment: false,
            qtyToInvoice: 2,
            name: 'Ink',
            productName: 'Ink',
            productId: 4,
            productType: 'consu',
            productUomId: 5,
            discount: 0,
            priceUnit: 10,
            taxIds: [],
            collapsePrices: false,
            collapseComposition: false,
            extraTaxData: false,
            downpaymentAccountIds: [],
          },
        ],
      },
    ],
  });
  if (!draft) throw new Error('Expected an invoice draft');
  first.lines.push(...draft.lines);
  first.transactionIds.pop();
  expect(first.lines[0]?.saleLineIds).toEqual([8]);
  expect(second.lines).toEqual([]);
  expect(second.transactionIds).toEqual(['7', 7, 1]);
  expect(prepareSaleInvoiceHeader(order)).toEqual(second);
});
