import { describe, expect, test } from 'bun:test';
import {
  prepareInvoiceDeclarationId,
  saleOrderAmountNotYetInvoiced,
  saleOrderConfigurationErrors,
  saleOrderDoiDate,
  saleOrderDoiUse,
} from '@odoo/addon-l10n-it-edi-doi';
import type { DoiSaleOrder, DoiSaleOrderLine } from '@odoo/addon-l10n-it-edi-doi';

import { declaration } from './fixtures';

const DECLARATION = declaration();
const TAX_IDS = [3];

function line(overrides: Partial<DoiSaleOrderLine> = {}): DoiSaleOrderLine {
  return {
    id: 1,
    taxIds: TAX_IDS,
    productUomQty: 1,
    qtyInvoicedPosted: 0,
    priceUnit: 1000,
    discount: 0,
    ...overrides,
  };
}

function order(lines: DoiSaleOrderLine[], overrides: Partial<DoiSaleOrder> = {}): DoiSaleOrder {
  return { id: 1, declarationId: DECLARATION.id, notYetInvoiced: 0, lines, ...overrides };
}

describe('sale order Declaration of Intent values', () => {
  test('the date falls back to today', () => {
    // l10n_it_edi_doi/sale_order.py:42-45.
    expect(saleOrderDoiDate('2019-01-01', '2020-02-02')).toBe('2019-01-01');
    expect(saleOrderDoiDate(null, '2020-02-02')).toBe('2020-02-02');
  });

  test('use is the selected declaration or an Italian partner', () => {
    // l10n_it_edi_doi/sale_order.py:47-51.
    expect(saleOrderDoiUse(5, 'FR')).toBe(true);
    expect(saleOrderDoiUse(null, 'IT')).toBe(true);
    expect(saleOrderDoiUse(null, 'FR')).toBe(false);
  });
});

describe('sale order amount not yet invoiced', () => {
  // l10n_it_edi_doi/sale_order.py:212-256.
  const input = (orders: DoiSaleOrder[], extras: Record<string, unknown> = {}) => ({
    declaration: DECLARATION,
    orders,
    declarationTaxIds: TAX_IDS,
    ...extras,
  });

  test('zero without declaration or tax', () => {
    expect(saleOrderAmountNotYetInvoiced(input([order([line()])], { declaration: null }))).toBe(0);
    expect(saleOrderAmountNotYetInvoiced(input([order([line()])], { declarationTaxIds: [] }))).toBe(
      0,
    );
  });

  test('orders not using the declaration are ignored', () => {
    expect(saleOrderAmountNotYetInvoiced(input([order([line()], { declarationId: 999 })]))).toBe(0);
  });

  test('only lines carrying exactly the declaration tax count', () => {
    expect(
      saleOrderAmountNotYetInvoiced(
        input([
          order([
            line({ id: 1, productUomQty: 2 }),
            line({ id: 2, taxIds: [] }),
            line({ id: 3, taxIds: [3, 4] }),
            line({ id: 4, taxIds: [4, 3] }),
          ]),
        ]),
      ),
    ).toBe(2000);
  });

  test('the reduced price applies the discount', () => {
    expect(
      saleOrderAmountNotYetInvoiced(input([order([line({ productUomQty: 2, discount: 10 })])])),
    ).toBe(1800);
    expect(saleOrderAmountNotYetInvoiced(input([order([line({ discount: null })])]))).toBe(1000);
  });

  test('additional invoiced quantities are subtracted', () => {
    expect(
      saleOrderAmountNotYetInvoiced(
        input([order([line({ productUomQty: 2 })])], {
          additionalInvoicedQty: { 1: 1 },
        }),
      ),
    ).toBe(1000);
  });

  test('a line without a persisted id gets no additional quantity', () => {
    expect(
      saleOrderAmountNotYetInvoiced(
        input([order([line({ id: null, productUomQty: 2 })])], {
          additionalInvoicedQty: { 1: 1 },
        }),
      ),
    ).toBe(2000);
  });

  test('an order is counted only when its amount is positive', () => {
    expect(
      saleOrderAmountNotYetInvoiced(
        input([order([line({ productUomQty: 1, qtyInvoicedPosted: 2 })])]),
      ),
    ).toBe(0);
    expect(
      saleOrderAmountNotYetInvoiced(
        input([
          order([line({ id: 1, productUomQty: 1, qtyInvoicedPosted: 2 })], { id: 1 }),
          order([line({ id: 2, productUomQty: 1 })], { id: 2 }),
        ]),
      ),
    ).toBe(1000);
  });
});

describe('sale order configuration checks', () => {
  // l10n_it_edi_doi/sale_order.py:148-175.
  const tax = { id: 3, name: '0% E' };

  test('a declaration tax line needs a declaration', () => {
    expect(
      saleOrderConfigurationErrors({
        declarationSelected: false,
        blockingValidityWarnings: [],
        declarationTax: tax,
        lines: [{ taxIds: [3] }],
      }),
    ).toEqual(['Given the tax 0% E is applied, there should be a Declaration of Intent selected.']);
  });

  test('the declaration tax must be the only tax on the line', () => {
    expect(
      saleOrderConfigurationErrors({
        declarationSelected: true,
        blockingValidityWarnings: [],
        declarationTax: tax,
        lines: [{ taxIds: [3, 4] }],
      }),
    ).toEqual(['A line using tax 0% E should not contain any other taxes']);
  });

  test('an extra tax is reported whatever its position on the line', () => {
    // The check is recordset inequality, so [4, 3] differs from the single tax too.
    expect(
      saleOrderConfigurationErrors({
        declarationSelected: true,
        blockingValidityWarnings: [],
        declarationTax: tax,
        lines: [{ taxIds: [4, 3] }],
      }),
    ).toEqual(['A line using tax 0% E should not contain any other taxes']);
  });

  test('both errors can be reported together', () => {
    expect(
      saleOrderConfigurationErrors({
        declarationSelected: false,
        blockingValidityWarnings: [],
        declarationTax: tax,
        lines: [{ taxIds: [3, 4] }],
      }),
    ).toEqual([
      'Given the tax 0% E is applied, there should be a Declaration of Intent selected.',
      'A line using tax 0% E should not contain any other taxes',
    ]);
  });

  test('blocking warnings are included for a selected declaration', () => {
    expect(
      saleOrderConfigurationErrors({
        declarationSelected: true,
        blockingValidityWarnings: ['warning'],
        declarationTax: null,
        lines: [{ taxIds: [3] }],
      }),
    ).toEqual(['warning']);
  });
});

describe('invoice preparation', () => {
  // l10n_it_edi_doi/sale_order.py:121-136.
  test('the declaration is carried only without validity warning', () => {
    expect(prepareInvoiceDeclarationId(5, [])).toBe(5);
    expect(prepareInvoiceDeclarationId(5, ['warning'])).toBeNull();
    expect(prepareInvoiceDeclarationId(null, [])).toBeNull();
  });
});
