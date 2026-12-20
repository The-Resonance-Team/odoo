import { describe, expect, test } from 'bun:test';

import { gstSequenceWarning, invoiceLabel } from '@odoo/addon-l10n-in';

const label = (overrides: Partial<Parameters<typeof invoiceLabel>[0]> = {}) =>
  invoiceLabel({
    countryCode: 'IN',
    isSaleDocument: true,
    gstTreatment: 'regular',
    registrationType: 'regular',
    taxTypes: ['gst'],
    ...overrides,
  });

describe('invoice label (_get_l10n_in_invoice_label)', () => {
  test('undefined outside an Indian sale document', () => {
    expect(label({ countryCode: 'US' })).toBe(undefined);
    expect(label({ isSaleDocument: false })).toBe(undefined);
  });

  test('regular company with taxable, exempt and mixed lines', () => {
    // test_invoice_label.py: regular with taxable items.
    expect(label({ taxTypes: ['gst'] })).toBe('Tax Invoice');
    // regular with exempt items.
    expect(label({ taxTypes: ['exempt'] })).toBe('Bill of Supply');
    // regular with taxable and exempt items.
    expect(label({ taxTypes: ['gst', 'exempt'] })).toBe('Invoice');
  });

  test('overseas and SEZ are always Tax Invoice for a regular company', () => {
    expect(label({ gstTreatment: 'overseas', taxTypes: ['exempt'] })).toBe('Tax Invoice');
    expect(label({ gstTreatment: 'special_economic_zone', taxTypes: ['gst'] })).toBe('Tax Invoice');
  });

  test('unregistered and consumer mixed invoices are Invoice-cum-Bill of Supply', () => {
    expect(label({ gstTreatment: 'unregistered', taxTypes: ['gst', 'exempt'] })).toBe(
      'Invoice-cum-Bill of Supply',
    );
    expect(label({ gstTreatment: 'consumer', taxTypes: ['gst', 'exempt'] })).toBe(
      'Invoice-cum-Bill of Supply',
    );
  });

  test('composition is Bill of Supply and the fallbacks are Invoice', () => {
    expect(label({ registrationType: 'composition', taxTypes: ['gst'] })).toBe('Bill of Supply');
    expect(label({ taxTypes: [] })).toBe('Invoice');
    // A tax without an Indian type is in the set and is not exempt.
    expect(label({ gstTreatment: 'unregistered', taxTypes: [null, 'exempt'] })).toBe(
      'Invoice-cum-Bill of Supply',
    );
    expect(label({ gstTreatment: 'consumer', taxTypes: [null] })).toBe('Tax Invoice');
  });
});

describe('GST sequence warning (rule 46(b))', () => {
  const warning = (
    name: string | null,
    overrides: Partial<Parameters<typeof gstSequenceWarning>[0]> = {},
  ) =>
    gstSequenceWarning({
      countryCode: 'IN',
      registrationType: 'regular',
      journalType: 'sale',
      name,
      ...overrides,
    });

  test('no warning for a valid name of at most 16 characters', () => {
    expect(warning('INV/2025/0001')).toBe(null);
    expect(warning('ABCDEFGHIJKLMNOP')).toBe(null);
    expect(warning(null)).toBe(null);
  });

  test('warns past 16 characters or with other special characters', () => {
    expect(warning('ABCDEFGHIJKLMNOPQ')).toEqual({
      title: 'Invalid sequence as per GST rule 46(b)',
      message:
        'The invoice number should not exceed 16 characters\n' +
        "and must only contain '-' (hyphen) and '/' (slash) as special characters",
    });
    expect(warning('INV 2025 0001')?.title).toBe('Invalid sequence as per GST rule 46(b)');
    expect(warning('INV#2025')?.title).toBe('Invalid sequence as per GST rule 46(b)');
  });

  test('no GST warning outside an Indian registered sale journal', () => {
    expect(warning('ABCDEFGHIJKLMNOPQ', { countryCode: 'US' })).toBe(null);
    expect(warning('ABCDEFGHIJKLMNOPQ', { registrationType: null })).toBe(null);
    expect(warning('ABCDEFGHIJKLMNOPQ', { journalType: 'purchase' })).toBe(null);
  });
});
