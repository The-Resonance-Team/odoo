import { describe, expect, test } from 'bun:test';

import { invoiceReferenceForInvoice, invoiceReferenceForPartner } from '@odoo/addon-l10n-be';

// Ported from odoo-old/addons/l10n_be/models/account_move.py:20-50
// (Odoo 20 @ 67611077d3ee). Odoo runs these through the ORM; the rewrite calls
// the pure functions with the same field values. The expected references are
// the Odoo docstring examples plus values computed with the same mod-97 rule.
describe('Belgian structured communication (OGM-VCS)', () => {
  test('partner reference: Odoo docstring example', () => {
    // "if an invoice is issued for the partner with internal reference
    // 'food buyer 654' ... the reference will be '+++000/0000/65472+++'".
    expect(invoiceReferenceForPartner('food buyer 654', 999)).toBe('+++000/0000/65472+++');
  });

  test('no usable partner reference falls back to the partner id', () => {
    expect(invoiceReferenceForPartner('', 654)).toBe('+++000/0000/65472+++');
    expect(invoiceReferenceForPartner(null, 654)).toBe('+++000/0000/65472+++');
    expect(invoiceReferenceForPartner(undefined, 654)).toBe('+++000/0000/65472+++');
    expect(invoiceReferenceForPartner('ABC', 654)).toBe('+++000/0000/65472+++');
  });

  test('partner reference keeps only its last ten digits', () => {
    expect(invoiceReferenceForPartner('123456789012345', 1)).toBe('+++678/9012/34596+++');
  });

  test('invoice reference: Odoo docstring example', () => {
    // "if an invoice is issued with id 654 ... '+++000/0000/65472+++'".
    expect(invoiceReferenceForInvoice(654)).toBe('+++000/0000/65472+++');
  });

  test('invoice ids are padded but never truncated', () => {
    expect(invoiceReferenceForInvoice(123456789012)).toBe('+++123/4567/8901218+++');
  });

  test('a zero remainder becomes check number 97', () => {
    expect(invoiceReferenceForInvoice(97)).toBe('+++000/0000/09797+++');
  });

  test('the check number is the data modulo 97 (0 -> 97)', () => {
    for (const id of [1, 42, 97, 194, 654, 12345, 123456789012]) {
      const digits = invoiceReferenceForInvoice(id).replace(/\D/g, '');
      const data = BigInt(digits.slice(0, -2));
      const check = Number(digits.slice(-2));
      expect(check).toBe(Number(data % 97n || 97n));
    }
  });

  test('bigint ids behave like numbers', () => {
    expect(invoiceReferenceForInvoice(654n)).toBe(invoiceReferenceForInvoice(654));
    expect(invoiceReferenceForPartner('food buyer 654', 1n)).toBe('+++000/0000/65472+++');
  });
});
