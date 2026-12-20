import { describe, expect, test } from 'bun:test';

import {
  NORWAY_INVOICE_REFERENCE_LABEL,
  NORWAY_INVOICE_REFERENCE_MODEL,
  invoiceReferenceModelOnDelete,
} from '@odoo/addon-l10n-no';

describe('account.journal invoice reference extension', () => {
  test('adds the Norway model with its Odoo label', () => {
    expect(NORWAY_INVOICE_REFERENCE_MODEL).toBe('no');
    expect(NORWAY_INVOICE_REFERENCE_LABEL).toBe('Norway (000001024000083)');
  });

  test('ondelete rewrites to the Odoo default model', () => {
    expect(invoiceReferenceModelOnDelete()).toBe('odoo');
  });
});
