import { describe, expect, test } from 'bun:test';

import {
  documentTypeDisplayName,
  formatDocumentNumber,
} from '@odoo/addon-l10n-latam-invoice-document';

describe('l10n_latam.document.type', () => {
  test('_compute_display_name prefixes the code in parentheses', () => {
    // l10n_latam_invoice_document/models/l10n_latam_document_type.py:37-43
    expect(documentTypeDisplayName({ name: 'Invoice', code: '01' })).toBe('(01) Invoice');
    expect(documentTypeDisplayName({ name: 'Invoice', code: null })).toBe('Invoice');
    expect(documentTypeDisplayName({ name: 'Invoice', code: '' })).toBe('Invoice');
  });

  test('_format_document_number base hook returns the number unchanged', () => {
    // l10n_latam_document_type.py:29-35: localizations override it.
    expect(formatDocumentNumber('0001-00000001')).toBe('0001-00000001');
    expect(formatDocumentNumber('ABC123')).toBe('ABC123');
    expect(formatDocumentNumber('')).toBe('');
  });
});
