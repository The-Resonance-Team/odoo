import { describe, expect, test } from 'bun:test';

import {
  defaultInvoiceReferenceModel,
  SI_INVOICE_REFERENCE_FALLBACK,
  SI_INVOICE_REFERENCE_LABEL,
  SI_INVOICE_REFERENCE_MODEL,
} from '../index';

describe('defaultInvoiceReferenceModel', () => {
  // account/models/account_journal.py:60-68.
  const models = ['odoo', 'be', 'si', 'fi'] as const;

  test('picks the first model starting with the lowercased country code', () => {
    expect(defaultInvoiceReferenceModel('SI', models)).toBe('si');
    expect(defaultInvoiceReferenceModel('si', models)).toBe('si');
    expect(defaultInvoiceReferenceModel('BE', models)).toBe('be');
  });

  test('falls back to odoo without a matching model', () => {
    expect(defaultInvoiceReferenceModel('US', models)).toBe(SI_INVOICE_REFERENCE_FALLBACK);
    expect(defaultInvoiceReferenceModel('', models)).toBe('odoo');
    expect(defaultInvoiceReferenceModel(null, models)).toBe('odoo');
    expect(defaultInvoiceReferenceModel('SI', [])).toBe('odoo');
  });

  test('a prefix, not the exact code, is what matches', () => {
    expect(defaultInvoiceReferenceModel('SI', ['odoo', 'si_alt'])).toBe('si_alt');
  });
});

describe('the si selection entry', () => {
  test('has the model value and label of l10n_si/models/account_journal.py:8-10', () => {
    expect(SI_INVOICE_REFERENCE_MODEL).toBe('si');
    expect(SI_INVOICE_REFERENCE_LABEL).toBe('Slovenian 01 (SI01 25-1235-8403)');
  });
});
