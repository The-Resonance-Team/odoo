import { describe, expect, test } from 'bun:test';

import { casInvoiceReportValues } from '@odoo/addon-l10n-ph-invoice';
import type { CasInvoiceReportInput } from '@odoo/addon-l10n-ph-invoice';

// Ported from odoo-old/addons/l10n_ph_invoice/models/account_move.py:32-68 and
// odoo-old/addons/l10n_ph_invoice/tests/test_invoice_report.py.
//
// The base values come from the parent localization method
// (l10n_ph/models/account_move.py:33-76), which addon-l10n-ph owns; the
// numbers below are the pre-override breakdown of test_invoice_with_all_privileges.

const base: CasInvoiceReportInput['base'] = {
  vatable_base: 1950,
  vatable_tax: 234,
  zero_rated_base: 950,
  vat_exempt_base: 1299.992,
  percentage_tax_base: 0,
  withholding_tax: 0,
  category: 'mixed',
  has_vat: true,
};

const taxGroupIds = { vatable: 1, zero_rated: 2, vat_exempt: 3, percentage_tax: 4 };

describe('_l10n_ph_cas_get_invoice_report_values override (account_move.py:32-68)', () => {
  test('mixed SC and special privileges', () => {
    // test_invoice_with_all_privileges (test file:43-88): totals
    // Gross Sales 4499.99, Less: Discount [SC/5% Senior Citizen Discount] 300,
    // Add: VAT 234, Total 4433.99; breakdown VATable 1950, VAT 234,
    // Zero-Rated 1000, VAT-Exempt 1499.99.
    const values = casInvoiceReportValues({
      base,
      taxGroupIds,
      currencyRounding: 0.01,
      privilegeLines: [
        {
          taxGroupIds: [3],
          specialDiscountAmount: 199.998,
          privilege: { discountType: 'sc', name: '20% Senior Citizen Discount' },
        },
        {
          taxGroupIds: [1],
          specialDiscountAmount: 50,
          privilege: { discountType: 'special', name: '5% Senior Citizen Discount' },
        },
        {
          taxGroupIds: [2],
          specialDiscountAmount: 50,
          privilege: { discountType: 'special', name: '5% Senior Citizen Discount' },
        },
      ],
    });
    expect(values.vatable_base).toBe(1950);
    expect(values.vatable_tax).toBe(234);
    expect(values.zero_rated_base).toBe(1000);
    expect(values.vat_exempt_base).toBeCloseTo(1499.99, 6);
    expect(values.percentage_tax_base).toBe(0);
    expect(values.privilege_label).toBe('SC/5% Senior Citizen Discount');
    expect(values.privilege_discount).toBe(300);
  });

  test('a PWD privilege uses its short label', () => {
    // test_privilege_with_withholding_tax (test file:119-137) expects "PWD".
    const values = casInvoiceReportValues({
      base: { ...base, withholding_tax: 8 },
      taxGroupIds,
      currencyRounding: 0.01,
      privilegeLines: [
        {
          taxGroupIds: [3],
          specialDiscountAmount: 20,
          privilege: { discountType: 'pwd', name: '20% PWD Discount' },
        },
      ],
    });
    expect(values.privilege_label).toBe('PWD');
    expect(values.privilege_discount).toBe(20);
    expect(values.vat_exempt_base).toBeCloseTo(1319.992, 6);
    expect(values.withholding_tax).toBe(8);
  });

  test('nothing is added while no privilege is applied', () => {
    // test_invoice_with_all_privileges first asserts no ID No. and no discount.
    const values = casInvoiceReportValues({
      base,
      taxGroupIds,
      currencyRounding: 0.01,
      privilegeLines: [],
    });
    expect(values).toEqual({
      ...base,
      privilege_label: '',
      privilege_discount: 0,
    });
  });

  test('VATable sales are never adjusted and unresolved groups are skipped', () => {
    const values = casInvoiceReportValues({
      base,
      taxGroupIds: { ...taxGroupIds, percentage_tax: false },
      currencyRounding: 0.01,
      privilegeLines: [
        {
          // 1 is VATable, 4 is not resolved, 3 appears twice.
          taxGroupIds: [1, 4, 3, 3],
          specialDiscountAmount: 5,
          privilege: { discountType: 'special', name: 'Special' },
        },
      ],
    });
    expect(values.vatable_base).toBe(1950);
    expect(values.percentage_tax_base).toBe(0);
    expect(values.vat_exempt_base).toBeCloseTo(1299.992 + 10, 6);
    expect(values.privilege_discount).toBe(5);
  });
});
