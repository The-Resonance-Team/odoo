import { describe, expect, test } from 'bun:test';
import {
  composeDoiWarning,
  moveDirectionSign,
  moveDoiWarning,
  saleOrderDoiWarning,
} from '@odoo/addon-l10n-it-edi-doi';

import { COMPANY, declaration, EUR, formatEur, ITALIAN_PARTNER } from './fixtures';

// account_move.py:98-143 and sale_order.py:79-111.

const validity = {
  company: COMPANY,
  commercialPartner: ITALIAN_PARTNER,
  currency: EUR,
  formatAmount: formatEur,
};

describe('warning composition', () => {
  test("'{}\n\n{}'.format(...).strip()", () => {
    expect(composeDoiWarning(['a', 'b'], 'c')).toBe('a\nb\n\nc');
    expect(composeDoiWarning([], 'c')).toBe('c');
    expect(composeDoiWarning(['a'], '')).toBe('a');
    expect(composeDoiWarning([], '')).toBe('');
  });
});

describe('move warning', () => {
  const move = (overrides: Record<string, unknown> = {}) => ({
    state: 'draft',
    moveType: 'out_invoice',
    date: '2019-06-01',
    doiAmount: 4000,
    directionSign: moveDirectionSign('out_invoice'),
    lines: [],
    ...overrides,
  });

  test('nothing without declaration, sale document or non-cancelled state', () => {
    expect(
      moveDoiWarning({
        declaration: null,
        move: move(),
        orders: [],
        declarationTaxIds: [],
        convertQuantity: (quantity) => quantity,
        ...validity,
      }),
    ).toBe('');
    expect(
      moveDoiWarning({
        declaration: declaration(),
        move: move({ moveType: 'in_invoice' }),
        orders: [],
        declarationTaxIds: [],
        convertQuantity: (quantity) => quantity,
        ...validity,
      }),
    ).toBe('');
    expect(
      moveDoiWarning({
        declaration: declaration(),
        move: move({ state: 'cancel' }),
        orders: [],
        declarationTaxIds: [],
        convertQuantity: (quantity) => quantity,
        ...validity,
      }),
    ).toBe('');
  });

  test('Odoo test_invoice_line_edit vector: 2 x 2000 on a draft invoice', () => {
    expect(
      moveDoiWarning({
        declaration: declaration(),
        move: move(),
        orders: [],
        declarationTaxIds: [3],
        convertQuantity: (quantity) => quantity,
        ...validity,
      }),
    ).toBe(
      'Pay attention, the threshold of your Declaration of Intent test 2019-threshold 1000 of 1,000.00\u00a0€ is exceeded by 3,000.00\u00a0€, this document included.\n' +
        'Invoiced: 4,000.00\u00a0€; Not Yet Invoiced: 0.00\u00a0€',
    );
  });

  test('Odoo test_invoice vector after posting: stored amounts, no replay', () => {
    expect(
      moveDoiWarning({
        declaration: declaration({ invoiced: 2000 }),
        move: move({ state: 'posted', doiAmount: 2000 }),
        orders: [],
        declarationTaxIds: [3],
        convertQuantity: (quantity) => quantity,
        ...validity,
      }),
    ).toBe(
      'Pay attention, the threshold of your Declaration of Intent test 2019-threshold 1000 of 1,000.00\u00a0€ is exceeded by 1,000.00\u00a0€, this document included.\n' +
        'Invoiced: 2,000.00\u00a0€; Not Yet Invoiced: 0.00\u00a0€',
    );
  });

  test('posting is replayed on the linked sale order quantities', () => {
    const saleLine = {
      id: 11,
      orderId: 1,
      taxIds: [3],
      productUomQty: 2,
      qtyInvoicedPosted: 0,
      priceUnit: 1000,
      discount: 0,
      uom: 'unit',
    };
    expect(
      moveDoiWarning({
        declaration: declaration({ notYetInvoiced: 2000 }),
        move: move({
          doiAmount: 1000,
          lines: [{ quantity: 1, uom: 'unit', saleLines: [saleLine] }],
        }),
        orders: [{ id: 1, declarationId: 100, notYetInvoiced: 2000, lines: [saleLine] }],
        declarationTaxIds: [3],
        convertQuantity: (quantity) => quantity,
        ...validity,
      }),
    ).toBe(
      'Pay attention, the threshold of your Declaration of Intent test 2019-threshold 1000 of 1,000.00\u00a0€ is exceeded by 1,000.00\u00a0€, this document included.\n' +
        'Invoiced: 1,000.00\u00a0€; Not Yet Invoiced: 1,000.00\u00a0€',
    );
  });

  test('the invoice line unit of measure is converted to the sale line one', () => {
    const saleLine = {
      id: 11,
      orderId: 1,
      taxIds: [3],
      productUomQty: 20,
      qtyInvoicedPosted: 0,
      priceUnit: 100,
      discount: 0,
      uom: 'unit',
    };
    expect(
      moveDoiWarning({
        declaration: declaration({ notYetInvoiced: 2000 }),
        move: move({
          doiAmount: 1200,
          lines: [{ quantity: 1, uom: 'dozen', saleLines: [saleLine] }],
        }),
        orders: [{ id: 1, declarationId: 100, notYetInvoiced: 2000, lines: [saleLine] }],
        declarationTaxIds: [3],
        convertQuantity: (quantity, fromUom, toUom) =>
          fromUom === 'dozen' && toUom === 'unit' ? quantity * 12 : quantity,
        ...validity,
      }),
    ).toContain('Invoiced: 1,200.00\u00a0€; Not Yet Invoiced: 800.00\u00a0€');
  });
});

describe('sale order warning', () => {
  const order = (overrides: Record<string, unknown> = {}) => ({
    state: 'draft',
    date: '2019-06-01',
    notYetInvoiced: 4000,
    originNotYetInvoiced: 0,
    ...overrides,
  });

  test('nothing without declaration or on a cancelled order', () => {
    expect(saleOrderDoiWarning({ declaration: null, order: order(), ...validity })).toBe('');
    expect(
      saleOrderDoiWarning({
        declaration: declaration(),
        order: order({ state: 'cancel' }),
        ...validity,
      }),
    ).toBe('');
  });

  test('Odoo test_sale_order_line_edit vector: 2 x 2000 planned', () => {
    expect(saleOrderDoiWarning({ declaration: declaration(), order: order(), ...validity })).toBe(
      'Pay attention, the threshold of your Declaration of Intent test 2019-threshold 1000 of 1,000.00\u00a0€ is exceeded by 3,000.00\u00a0€, this document included.\n' +
        'Invoiced: 0.00\u00a0€; Not Yet Invoiced: 4,000.00\u00a0€',
    );
  });

  test('a confirmed order replaces its stored contribution', () => {
    // declaration.not_yet_invoiced holds 5000: 2000 for this order and 3000 for others.
    expect(
      saleOrderDoiWarning({
        declaration: declaration({ notYetInvoiced: 5000 }),
        order: order({ state: 'sale', originNotYetInvoiced: 2000, notYetInvoiced: 3000 }),
        ...validity,
      }),
    ).toBe(
      'Pay attention, the threshold of your Declaration of Intent test 2019-threshold 1000 of 1,000.00\u00a0€ is exceeded by 5,000.00\u00a0€, this document included.\n' +
        'Invoiced: 0.00\u00a0€; Not Yet Invoiced: 6,000.00\u00a0€',
    );
  });

  test('validity warnings precede the threshold warning', () => {
    expect(
      saleOrderDoiWarning({
        declaration: declaration({ state: 'terminated' }),
        order: order(),
        ...validity,
      }),
    ).toBe(
      'The Declaration of Intent must be active.\n\n' +
        'Pay attention, the threshold of your Declaration of Intent test 2019-threshold 1000 of 1,000.00\u00a0€ is exceeded by 3,000.00\u00a0€, this document included.\n' +
        'Invoiced: 0.00\u00a0€; Not Yet Invoiced: 4,000.00\u00a0€',
    );
  });
});
