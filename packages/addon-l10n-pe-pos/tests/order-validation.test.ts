import { describe, expect, test } from 'bun:test';

import { validateOrder } from '@odoo/addon-l10n-pe-pos';

// Odoo 20 source:
// l10n_pe_pos/static/src/app/utils/order_payment_validation.js:6-26.
const DIALOG = { title: 'Missing Field', body: 'An Identification Number Is Required' } as const;

describe('payment validation (order_payment_validation.js)', () => {
  test('outside Peru the base result stands', () => {
    expect(validateOrder({ baseValid: true, isPeruvianCompany: false, partner: null })).toEqual({
      valid: true,
      editPartner: false,
      dialog: null,
    });
    expect(
      validateOrder({ baseValid: false, isPeruvianCompany: false, partner: { vat: false } }),
    ).toEqual({ valid: false, editPartner: false, dialog: null });
  });

  test('in Peru a partner without VAT is refused and the partner form opens', () => {
    expect(
      validateOrder({ baseValid: true, isPeruvianCompany: true, partner: { vat: false } }),
    ).toEqual({ valid: false, editPartner: true, dialog: DIALOG });
    expect(
      validateOrder({ baseValid: true, isPeruvianCompany: true, partner: { vat: '' } }),
    ).toEqual({ valid: false, editPartner: true, dialog: DIALOG });
  });

  test('in Peru a partner with VAT passes', () => {
    expect(
      validateOrder({ baseValid: true, isPeruvianCompany: true, partner: { vat: '70025425' } }),
    ).toEqual({ valid: true, editPartner: false, dialog: null });
  });

  test('in Peru a missing partner is allowed, like Odoo', () => {
    expect(validateOrder({ baseValid: true, isPeruvianCompany: true, partner: null })).toEqual({
      valid: true,
      editPartner: false,
      dialog: null,
    });
  });

  test('an already invalid order never opens the dialog', () => {
    expect(
      validateOrder({ baseValid: false, isPeruvianCompany: true, partner: { vat: false } }),
    ).toEqual({ valid: false, editPartner: false, dialog: null });
  });
});
