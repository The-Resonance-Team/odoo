import { describe, expect, test } from 'bun:test';

import { keShowWhCertificateFields, type KeWhCertificateContext } from '@odoo/addon-l10n-ke';

const context = (overrides: Partial<KeWhCertificateContext> = {}): KeWhCertificateContext => ({
  countryCode: 'KE',
  moveType: 'out_invoice',
  paymentState: 'paid',
  ...overrides,
});

describe('withholding certificate block (l10n_ke/views/account_move_views.xml:9)', () => {
  test('shows for a paid Kenyan customer invoice', () => {
    expect(keShowWhCertificateFields(context())).toBe(true);
  });

  test('hides outside Kenya, for other moves and before payment', () => {
    expect(keShowWhCertificateFields(context({ countryCode: 'UG' }))).toBe(false);
    expect(keShowWhCertificateFields(context({ countryCode: null }))).toBe(false);
    expect(keShowWhCertificateFields(context({ moveType: 'in_invoice' }))).toBe(false);
    expect(keShowWhCertificateFields(context({ moveType: 'out_refund' }))).toBe(false);
    expect(keShowWhCertificateFields(context({ paymentState: 'not_paid' }))).toBe(false);
  });
});
