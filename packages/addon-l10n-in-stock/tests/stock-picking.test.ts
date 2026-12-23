import { describe, expect, test } from 'bun:test';

import {
  l10nInDropshipDestPartner,
  l10nInFiscalPosition,
  l10nInInvoicePartner,
  shouldGenerateCommercialInvoice,
} from '@odoo/addon-l10n-in-stock';

// Ported from odoo-old/addons/l10n_in_stock/models/stock_picking.py:10-33
// (Odoo 20 @ 67611077d3ee). The addon has no tests of its own; each case is the
// method's documented return value.

describe('shouldGenerateCommercialInvoice (stock_picking.py:10-12)', () => {
  test('always returns True after calling super()', () => {
    expect(shouldGenerateCommercialInvoice()).toBe(true);
  });
});

describe('picking hooks (stock_picking.py:14-33)', () => {
  test('_get_l10n_in_dropship_dest_partner is a pass returning None (:14-19)', () => {
    expect(l10nInDropshipDestPartner()).toBeNull();
  });

  test('_l10n_in_get_invoice_partner is a pass returning None (:21-26)', () => {
    expect(l10nInInvoicePartner()).toBeNull();
  });

  test('_l10n_in_get_fiscal_position is a pass returning None (:28-33)', () => {
    expect(l10nInFiscalPosition()).toBeNull();
  });
});
