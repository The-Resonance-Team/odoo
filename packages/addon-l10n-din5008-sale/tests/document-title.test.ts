import { describe, expect, test } from 'bun:test';

import {
  SALE_ORDER_TITLE,
  SALE_PROFORMA_TITLE,
  SALE_QUOTATION_TITLE,
  saleDocumentTitle,
  type SaleTitleInput,
} from '../index';

// Expected values are transcribed from the Odoo 20 template:
// l10n_din5008_sale/report/din5008_sale_templates.xml:93-99.

const order = (overrides: Partial<SaleTitleInput> = {}): SaleTitleInput => ({
  model: 'sale.order',
  state: 'sale',
  ...overrides,
});

describe('saleDocumentTitle', () => {
  test('a proforma context wins over the state (:95)', () => {
    expect(saleDocumentTitle(order({ proforma: true, state: 'draft' }))).toBe('Pro Forma Invoice');
    expect(saleDocumentTitle(order({ proforma: true, state: 'sale' }))).toBe('Pro Forma Invoice');
  });

  test('draft and sent are a Quotation (:96)', () => {
    expect(saleDocumentTitle(order({ state: 'draft' }))).toBe('Quotation');
    expect(saleDocumentTitle(order({ state: 'sent' }))).toBe('Quotation');
  });

  test('every other state is a Sales Order (:97)', () => {
    expect(saleDocumentTitle(order({ state: 'sale' }))).toBe('Sales Order');
    expect(saleDocumentTitle(order({ state: 'cancel' }))).toBe('Sales Order');
    expect(saleDocumentTitle(order({ state: null }))).toBe('Sales Order');
  });

  test('another model or no record renders nothing (:94)', () => {
    expect(saleDocumentTitle({ model: 'sale.order.line', state: 'sale' })).toBe('');
    expect(saleDocumentTitle({ model: 'account.move', state: 'sale', proforma: true })).toBe('');
    expect(saleDocumentTitle(null)).toBe('');
    expect(saleDocumentTitle(undefined)).toBe('');
  });

  test('the title constants are the Odoo source strings', () => {
    expect(SALE_PROFORMA_TITLE).toBe('Pro Forma Invoice');
    expect(SALE_QUOTATION_TITLE).toBe('Quotation');
    expect(SALE_ORDER_TITLE).toBe('Sales Order');
  });
});
