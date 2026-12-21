import { describe, expect, test } from 'bun:test';

import {
  LK_INVOICE_REPORT,
  lkAddressLayout,
  lkInvoiceReportName,
  lkInvoiceTitle,
  lkShowModeOfPayment,
  lkSupplyDateLabel,
} from '@odoo/addon-l10n-lk';

describe('LK invoice report display (l10n_lk account_move.py and report_invoice.xml)', () => {
  test('LK fiscal country routes to the LK document template', () => {
    // account_move.py:85-89; Odoo test_get_name_invoice_report_lk
    expect(lkInvoiceReportName('LK')).toBe(LK_INVOICE_REPORT);
    expect(lkInvoiceReportName('US')).toBeNull();
    expect(lkInvoiceReportName(null)).toBeNull();
  });

  test('a tax invoice replaces the title and delivery-date label', () => {
    // report_invoice.xml:4-12
    expect(lkInvoiceTitle(true)).toBe('Tax Invoice');
    expect(lkInvoiceTitle(false)).toBeNull();
    expect(lkSupplyDateLabel(true)).toBe('Supply Date');
    expect(lkSupplyDateLabel(false)).toBeNull();
  });

  test('mode of payment needs a tax invoice and a preferred payment line', () => {
    // report_invoice.xml:14-19
    expect(lkShowModeOfPayment(true, true)).toBe(true);
    expect(lkShowModeOfPayment(true, false)).toBe(false);
    expect(lkShowModeOfPayment(false, true)).toBe(false);
  });

  test('address blocks swap between invoice and shipping bodies', () => {
    // report_invoice.xml:30-40
    expect(lkAddressLayout(false, true)).toEqual({
      informationBlock: null,
      address: 'invoice',
      customLayoutAddress: true,
    });
    expect(lkAddressLayout(false, false)).toEqual({
      informationBlock: null,
      address: 'invoice',
      customLayoutAddress: false,
    });
    expect(lkAddressLayout(true, true)).toEqual({
      informationBlock: 'invoice',
      address: 'shipping',
      customLayoutAddress: false,
    });
    expect(lkAddressLayout(true, false)).toEqual({
      informationBlock: 'shipping',
      address: 'invoice',
      customLayoutAddress: false,
    });
  });
});
