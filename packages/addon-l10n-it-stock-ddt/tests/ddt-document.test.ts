import { describe, expect, test } from 'bun:test';

import {
  documentTypeMapping,
  featuresForDocumentTypeSelection,
  invoiceIsDirect,
  type ItDocumentTypeMapping,
} from '@odoo/addon-l10n-it-stock-ddt';

// Source: odoo-old/addons/l10n_it_stock_ddt/models/account_invoice.py
// (Odoo 20 @ 67611077d3ee). The base TDxx mapping belongs to l10n_it_edi; the
// tests pass a small stand-in with the same shape.

describe('_l10n_it_edi_document_type_mapping (:14-22)', () => {
  const base: ItDocumentTypeMapping = {
    TD01: { move_types: ['in_invoice', 'out_invoice'], import_type: 'in_invoice' },
    TD07: { move_types: ['out_invoice'], simplified: true },
  };

  test('every type except TD07 requires a direct invoice, and TD24 is appended', () => {
    const mapped = documentTypeMapping(base);
    expect(mapped.TD01?.direct_invoice).toBe(true);
    expect(mapped.TD07?.direct_invoice).toBeUndefined();
    expect(mapped.TD24).toEqual({
      move_types: ['out_invoice'],
      import_type: 'in_invoice',
      direct_invoice: false,
    });
    expect(Object.keys(mapped)).toEqual(['TD01', 'TD07', 'TD24']);
  });

  test('an existing TD24 is replaced in place, keeping its position', () => {
    const mapped = documentTypeMapping({
      TD24: { move_types: ['out_invoice'], direct_invoice: true, custom: 'dropped' },
      TD01: { simplified: false },
    });
    expect(Object.keys(mapped)).toEqual(['TD24', 'TD01']);
    expect(mapped.TD24).toEqual({
      move_types: ['out_invoice'],
      import_type: 'in_invoice',
      direct_invoice: false,
    });
  });

  test('the base entries are copied, not mutated', () => {
    const before = JSON.stringify(base);
    const mapped = documentTypeMapping(base);
    expect(mapped.TD01?.move_types).toEqual(['in_invoice', 'out_invoice']);
    expect(mapped.TD07?.simplified).toBe(true);
    expect(JSON.stringify(base)).toBe(before);
  });
});

describe('_l10n_it_edi_invoice_is_direct (:24-29)', () => {
  test('an invoice without linked DDTs is direct', () => {
    expect(invoiceIsDirect([], '2024-05-01')).toBe(true);
    expect(invoiceIsDirect([], null)).toBe(true);
  });

  test('DDTs all done on the invoice date are direct, whatever the time', () => {
    expect(invoiceIsDirect(['2024-05-01 08:00:00', '2024-05-01 23:59:59'], '2024-05-01')).toBe(
      true,
    );
  });

  test('a DDT done another day makes the invoice not direct', () => {
    expect(invoiceIsDirect(['2024-05-01 08:00:00', '2024-05-02 00:00:01'], '2024-05-01')).toBe(
      false,
    );
  });

  test('an unset date_done or invoice_date is never direct', () => {
    expect(invoiceIsDirect([null], '2024-05-01')).toBe(false);
    expect(invoiceIsDirect([undefined], '2024-05-01')).toBe(false);
    expect(invoiceIsDirect(['2024-05-01 08:00:00'], null)).toBe(false);
  });

  test('Date values are compared as UTC days', () => {
    expect(
      invoiceIsDirect([new Date('2024-05-01T22:00:00Z')], new Date('2024-05-01T00:00:00Z')),
    ).toBe(true);
  });
});

describe('_l10n_it_edi_features_for_document_type_selection (:31-34)', () => {
  test('adds the direct_invoice feature to the base features', () => {
    const features = featuresForDocumentTypeSelection({ move_types: 'out_invoice' }, false);
    expect(features).toEqual({ move_types: 'out_invoice', direct_invoice: false });
  });

  test('overrides an inherited direct_invoice value', () => {
    expect(featuresForDocumentTypeSelection({ direct_invoice: false }, true)).toEqual({
      direct_invoice: true,
    });
  });
});
