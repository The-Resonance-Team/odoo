// Ported from odoo-old/addons/l10n_it_edi_sale/tests/test_edi_sale_order_pa.py
// (Odoo 20 @ 67611077d3ee). Odoo creates a sale order, confirms it and posts
// the invoice; here the pure mapping receives the same sale-order values and
// the expected invoice values are transcribed from the assertions.
import { describe, expect, test } from 'bun:test';

import {
  ORIGIN_DOCUMENT_TYPES,
  prepareInvoiceOriginValues,
  prepareInvoiceValues,
  type ItSaleOrderOriginInput,
} from '../index';

function saleOrder(overrides: ItSaleOrderOriginInput = {}): ItSaleOrderOriginInput {
  return {
    name: 'S00001',
    dateOrder: '2024-03-04 10:00:00',
    originDocumentType: null,
    originDocumentName: null,
    originDocumentDate: null,
    cig: null,
    cup: null,
    ...overrides,
  };
}

describe('_prepare_invoice (sale_order.py:39-66)', () => {
  test('CUP/CIG without origin fields fills them from the sale order (test file:52-70)', () => {
    expect(
      prepareInvoiceOriginValues(
        saleOrder({
          name: 'Test Sale Order 1',
          dateOrder: '2024-03-01 08:00:00',
          cup: '0123456789',
          cig: '0987654321',
        }),
      ),
    ).toEqual({
      l10n_it_cup: '0123456789',
      l10n_it_cig: '0987654321',
      l10n_it_origin_document_name: 'Test Sale Order 1',
      l10n_it_origin_document_type: 'purchase_order',
      l10n_it_origin_document_date: '2024-03-01 08:00:00',
    });
  });

  test('one origin field filled suppresses the sale-order defaults (test file:72-90)', () => {
    expect(
      prepareInvoiceOriginValues(
        saleOrder({
          dateOrder: '2024-03-02 08:00:00',
          cup: '0123456789',
          originDocumentType: 'contract',
          originDocumentDate: '2024-02-23',
        }),
      ),
    ).toEqual({
      l10n_it_cup: '0123456789',
      l10n_it_cig: null,
      l10n_it_origin_document_name: null,
      l10n_it_origin_document_type: 'contract',
      l10n_it_origin_document_date: '2024-02-23',
    });
  });

  test('no PA field leaves the invoice values untouched (test file:92-104)', () => {
    expect(prepareInvoiceOriginValues(saleOrder({ dateOrder: '2024-03-03 08:00:00' }))).toEqual({});
  });

  test('a name alone counts as an origin field and copies the empty type and date', () => {
    expect(
      prepareInvoiceOriginValues(
        saleOrder({ originDocumentName: 'Contract 7', cig: 'cig-1', cup: 'cup-1' }),
      ),
    ).toEqual({
      l10n_it_origin_document_type: null,
      l10n_it_origin_document_name: 'Contract 7',
      l10n_it_origin_document_date: null,
      l10n_it_cig: 'cig-1',
      l10n_it_cup: 'cup-1',
    });
  });

  test('CIG alone also selects the purchase-order branch', () => {
    expect(prepareInvoiceOriginValues(saleOrder({ name: 'S00042', cig: 'cig-1' }))).toEqual({
      l10n_it_origin_document_type: 'purchase_order',
      l10n_it_origin_document_name: 'S00042',
      l10n_it_origin_document_date: '2024-03-04 10:00:00',
      l10n_it_cig: 'cig-1',
      l10n_it_cup: null,
    });
  });

  test('empty strings are unset, as in Odoo truthiness', () => {
    expect(
      prepareInvoiceOriginValues(
        saleOrder({ originDocumentType: null, originDocumentName: '', cig: '', cup: '' }),
      ),
    ).toEqual({});
  });

  test('a null date does not count as an origin field', () => {
    expect(prepareInvoiceOriginValues(saleOrder({ originDocumentDate: null }))).toEqual({});
  });
});

describe('prepareInvoiceValues', () => {
  test('keeps the base invoice dict and overwrites the mapped keys', () => {
    const base = {
      partner_id: 7,
      invoice_origin: 'S00001',
      l10n_it_cig: 'stale',
    };
    expect(prepareInvoiceValues(base, saleOrder({ name: 'S00001', cig: 'cig-1' }))).toEqual({
      partner_id: 7,
      invoice_origin: 'S00001',
      l10n_it_origin_document_type: 'purchase_order',
      l10n_it_origin_document_name: 'S00001',
      l10n_it_origin_document_date: '2024-03-04 10:00:00',
      l10n_it_cig: 'cig-1',
      l10n_it_cup: null,
    });
  });

  test('returns the base values unchanged when no branch applies', () => {
    const base = { partner_id: 7, l10n_it_cig: 'manual' };
    expect(prepareInvoiceValues(base, saleOrder())).toEqual(base);
  });
});

describe('l10n_it_origin_document_type selection (sale_order.py:7-11)', () => {
  test('the three values and labels match the Odoo selection', () => {
    expect(ORIGIN_DOCUMENT_TYPES).toEqual([
      { value: 'purchase_order', label: 'Purchase Order' },
      { value: 'contract', label: 'Contract' },
      { value: 'agreement', label: 'Agreement' },
    ]);
  });
});
