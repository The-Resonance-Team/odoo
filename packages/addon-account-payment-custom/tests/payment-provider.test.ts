import { describe, expect, test } from 'bun:test';

import {
  computeWireTransferCronActive,
  filterAvailableProviders,
  getProviderCode,
  hasWireTransferProvider,
  REPORT_REASONS_MAPPING,
  shouldToggleWireTransferCron,
} from '@odoo/addon-account-payment-custom';
import type { PaymentProviderRef } from '@odoo/addon-account-payment-custom';

// Source: odoo-old/addons/account_payment_custom/models/payment_provider.py
// (Odoo 20 @ 67611077d3ee).

function provider(overrides: Partial<PaymentProviderRef> = {}): PaymentProviderRef {
  return { id: 1n, code: 'custom', customMode: 'wire_transfer', ...overrides };
}

describe('_get_code (:55-60)', () => {
  test('a custom wire transfer provider uses its mode as code', () => {
    expect(getProviderCode(provider())).toBe('wire_transfer');
  });

  test('other providers keep their code', () => {
    expect(getProviderCode(provider({ customMode: 'pay_on_invoice' }))).toBe('custom');
    expect(getProviderCode(provider({ code: 'stripe', customMode: null }))).toBe('stripe');
  });
});

describe('create (:14-20) and _toggle_confirm_wire_transfer_transactions_cron (:22-37)', () => {
  test('a wire transfer provider activates the cron', () => {
    // Odoo test_installing_provider_activates_auto_confirm_cron
    // (tests/test_payment_provider.py:26-30).
    expect(computeWireTransferCronActive([provider()])).toBe(true);
    expect(hasWireTransferProvider([provider({ customMode: 'pay_on_invoice' }), provider()])).toBe(
      true,
    );
  });

  test('without a wire transfer provider the cron is deactivated', () => {
    // Odoo test_uninstalling_provider_deactivates_auto_confirm_cron
    // (tests/test_payment_provider.py:32-36).
    expect(computeWireTransferCronActive([provider({ customMode: 'pay_on_invoice' })])).toBe(false);
    expect(computeWireTransferCronActive([])).toBe(false);
  });

  test('a missing cron record leaves the cron untouched', () => {
    expect(computeWireTransferCronActive([provider()], { cronExists: false })).toBeNull();
  });

  test('setup and removal toggle only for the wire transfer mode', () => {
    expect(shouldToggleWireTransferCron('wire_transfer')).toBe(true);
    expect(shouldToggleWireTransferCron('pay_on_invoice')).toBe(false);
    expect(shouldToggleWireTransferCron(null)).toBe(false);
    expect(shouldToggleWireTransferCron(undefined)).toBe(false);
  });
});

describe('_find_available_providers (:62-76)', () => {
  const wireTransfer = provider({ id: 1n });
  const payOnInvoice = provider({ id: 2n, customMode: 'pay_on_invoice' });
  const other = provider({ id: 3n, code: 'stripe', customMode: null });

  test('a pay-on-invoice provider is not available for invoices', () => {
    // Odoo test_pay_on_invoice_provider_not_available_for_invoices
    // (tests/test_payment_provider.py:38-45).
    const result = filterAvailableProviders([wireTransfer, payOnInvoice], { isInvoice: true });
    expect(result.providers).toEqual([wireTransfer]);
    expect(result.reportEntries).toEqual([
      {
        providerId: 2n,
        available: false,
        reason: REPORT_REASONS_MAPPING.unavailable_for_invoices,
      },
    ]);
  });

  test('a pay-on-invoice provider is available for sales orders', () => {
    // Odoo test_pay_on_invoice_provider_available_for_sales_orders
    // (tests/test_payment_provider.py:47-50).
    const result = filterAvailableProviders([wireTransfer, payOnInvoice], { isInvoice: false });
    expect(result.providers).toEqual([wireTransfer, payOnInvoice]);
    expect(result.reportEntries).toEqual([]);
  });

  test('for an invoice the other providers stay available', () => {
    const result = filterAvailableProviders([other, payOnInvoice, wireTransfer], {
      isInvoice: true,
    });
    expect(result.providers).toEqual([other, wireTransfer]);
    expect(result.reportEntries.map((entry) => entry.providerId)).toEqual([2n]);
  });
});
