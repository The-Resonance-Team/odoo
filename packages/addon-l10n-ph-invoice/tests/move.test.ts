import { describe, expect, test } from 'bun:test';

import {
  hasDiscountPrivilege,
  isSaleDocument,
  SALE_DOCUMENT_TYPES,
} from '@odoo/addon-l10n-ph-invoice';

// Ported from odoo-old/addons/l10n_ph_invoice/models/account_move.py:8-20 and
// odoo-old/addons/account/models/account_move.py:7398-7401.
describe('l10n_ph_has_discount_privilege (account_move.py:13-20)', () => {
  const privilegedProduct = { displayType: 'product', privilegeId: 7 };

  test('true on customer invoices and credit notes', () => {
    expect(hasDiscountPrivilege({ moveType: 'out_invoice', lines: [privilegedProduct] })).toBe(
      true,
    );
    expect(hasDiscountPrivilege({ moveType: 'out_refund', lines: [privilegedProduct] })).toBe(true);
  });

  test('false on vendor bills and receipts', () => {
    // test_privilege_not_applied_on_vendor_bill (test file:1090-1106).
    expect(hasDiscountPrivilege({ moveType: 'in_invoice', lines: [privilegedProduct] })).toBe(
      false,
    );
    expect(hasDiscountPrivilege({ moveType: 'out_receipt', lines: [privilegedProduct] })).toBe(
      false,
    );
  });

  test('only product lines with a privilege count', () => {
    expect(
      hasDiscountPrivilege({
        moveType: 'out_invoice',
        lines: [{ displayType: 'line_section', privilegeId: 7 }],
      }),
    ).toBe(false);
    expect(
      hasDiscountPrivilege({
        moveType: 'out_invoice',
        lines: [{ displayType: 'product', privilegeId: false }],
      }),
    ).toBe(false);
  });

  test('sale document types are get_sale_types without receipts', () => {
    expect([...SALE_DOCUMENT_TYPES]).toEqual(['out_invoice', 'out_refund']);
    expect(isSaleDocument('out_invoice')).toBe(true);
    expect(isSaleDocument('out_receipt')).toBe(false);
  });
});
