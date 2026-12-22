import { describe, expect, test } from 'bun:test';

import {
  esMandatoryBillingAddressFields,
  VAT_FIELD,
  type MandatoryBillingAddressInput,
} from '@odoo/addon-l10n-es-website-sale';

// Ported from odoo-old/addons/l10n_es_website_sale/tests/test_simplified_invoice.py
// (Odoo 20 @ 67611077d3ee) and models/res_partner.py:8-39. Odoo runs this through
// the ORM checkout flow; the rewrite calls the pure decision with the same values.
function input(
  overrides: Partial<MandatoryBillingAddressInput> = {},
): MandatoryBillingAddressInput {
  return {
    fieldNames: new Set(['name', 'email', 'vat']),
    companyCountryCode: 'ES',
    simplifiedInvoiceLimit: 400,
    orderAmountTotal: 100,
    ...overrides,
  };
}

describe('Spanish checkout billing fields (res_partner.py:8-39)', () => {
  test('test_01_invoice_below_limit: an order at or below the limit may omit VAT (res_partner.py:34-35)', () => {
    expect([...esMandatoryBillingAddressFields(input())].sort()).toEqual(['email', 'name']);
  });

  test('test_02_invoice_above_limit: an order above the limit keeps VAT mandatory (res_partner.py:36-37)', () => {
    const fields = esMandatoryBillingAddressFields(
      input({ fieldNames: new Set(['name', 'email']), orderAmountTotal: 500 }),
    );
    expect(fields.has(VAT_FIELD)).toBe(true);
    expect([...fields].sort()).toEqual(['email', 'name', 'vat']);
  });

  test('the limit itself is still within the simplified range (<= comparison)', () => {
    expect(esMandatoryBillingAddressFields(input({ orderAmountTotal: 400 })).has('vat')).toBe(
      false,
    );
    expect(esMandatoryBillingAddressFields(input({ orderAmountTotal: 400.01 })).has('vat')).toBe(
      true,
    );
  });

  test('without an order the amount is unknown, so VAT stays mandatory (res_partner.py:25-29)', () => {
    for (const orderAmountTotal of [null, undefined]) {
      const fields = esMandatoryBillingAddressFields(
        input({ fieldNames: new Set(['name']), orderAmountTotal }),
      );
      expect(fields.has(VAT_FIELD)).toBe(true);
    }
  });

  test('a zero-total order is an order, not a missing one', () => {
    const fields = esMandatoryBillingAddressFields(
      input({ fieldNames: new Set(['name', 'vat']), orderAmountTotal: 0 }),
    );
    expect(fields.has(VAT_FIELD)).toBe(false);
  });

  test('non-Spanish companies keep the base result (res_partner.py:19-20)', () => {
    const base = new Set(['name', 'vat']);
    const fields = esMandatoryBillingAddressFields(
      input({ fieldNames: base, companyCountryCode: 'FR', orderAmountTotal: 100 }),
    );
    expect(fields).toEqual(base);
  });

  test('the billing country does not matter: VAT is discarded below the limit anyway', () => {
    // The docstring (res_partner.py:9-10) says "regardless of the customer's
    // billing country"; country_sudo only feeds super().
    const fields = esMandatoryBillingAddressFields(
      input({ fieldNames: new Set(['name', 'vat']), orderAmountTotal: 100 }),
    );
    expect(fields.has(VAT_FIELD)).toBe(false);
  });

  test('the input set is not mutated', () => {
    const base = new Set(['name', 'vat']);
    esMandatoryBillingAddressFields(input({ fieldNames: base }));
    expect([...base].sort()).toEqual(['name', 'vat']);
  });
});
