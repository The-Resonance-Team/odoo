import { describe, expect, test } from 'bun:test';

import { l10nInFiscalPosition, l10nInInvoicePartner } from '../index';

// Ported from odoo-old/addons/l10n_in_sale_stock/models/stock_picking.py:9-19
// on top of l10n_in_stock/models/stock_picking.py:21-33
// (Odoo 20 @ 67611077d3ee).

describe('l10nInInvoicePartner (stock_picking.py:9-13)', () => {
  test('a sale order exposes its partner_invoice_id', () => {
    expect(l10nInInvoicePartner({ partnerInvoice: 7n })).toBe(7n);
  });

  test('a sale order with no invoice partner returns nothing', () => {
    expect(l10nInInvoicePartner({ partnerInvoice: null })).toBeNull();
  });

  test('without a sale order it is False (null)', () => {
    expect(l10nInInvoicePartner(null)).toBeNull();
  });
});

describe('l10nInFiscalPosition (stock_picking.py:15-19)', () => {
  test('a sale order exposes its fiscal_position_id', () => {
    expect(l10nInFiscalPosition({ fiscalPosition: 3n }, 9n)).toBe(3n);
  });

  test('a sale order with an empty fiscal position does not fall back to the base', () => {
    expect(l10nInFiscalPosition({ fiscalPosition: null }, 9n)).toBeNull();
  });

  test('without a sale order the base hook decides', () => {
    expect(l10nInFiscalPosition(null, 9n)).toBe(9n);
    expect(l10nInFiscalPosition(null, null)).toBeNull();
  });
});
