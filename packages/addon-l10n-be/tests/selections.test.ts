import { describe, expect, test } from 'bun:test';

import {
  BE_INVOICE_REFERENCE_MODEL,
  BE_INVOICE_REFERENCE_MODEL_FALLBACK,
  BE_INVOICE_REFERENCE_MODEL_LABEL,
  BE_TAX_SCOPES,
  beInvoiceReferenceModelOnDelete,
} from '@odoo/addon-l10n-be';

// odoo-old/addons/l10n_be/models/account_journal.py:7-12 and
// account_tax.py:4-9 (Odoo 20 @ 67611077d3ee).
describe('Belgium selection values', () => {
  test('invoice reference model', () => {
    expect(BE_INVOICE_REFERENCE_MODEL).toBe('be');
    expect(BE_INVOICE_REFERENCE_MODEL_LABEL).toBe('Belgium (+++000/2024/00182+++)');
    expect(BE_INVOICE_REFERENCE_MODEL_FALLBACK).toBe('odoo');
  });

  test('ondelete falls back to odoo only for be', () => {
    expect(beInvoiceReferenceModelOnDelete('be')).toBe('odoo');
    expect(beInvoiceReferenceModelOnDelete('odoo')).toBe('odoo');
    expect(beInvoiceReferenceModelOnDelete('partner')).toBe('partner');
  });

  test('tax scopes', () => {
    expect(BE_TAX_SCOPES).toEqual([
      { value: 'merch', label: 'Merchandise' },
      { value: 'invest', label: 'Investment' },
    ]);
  });
});
