import { describe, expect, test } from 'bun:test';

import {
  finalizeValidationError,
  invoiceButtonCommandName,
  invoiceButtonDisabled,
  isVietnamCompany,
  orderValidationError,
  refundOrderToInvoice,
  shouldDownloadInvoice,
  shouldFetchInvoiceFiles,
  shouldInvoiceRefund,
  shouldPromptRefundReason,
} from '@odoo/addon-l10n-vn-edi-viettel-pos';

// Ported from odoo-old/addons/l10n_vn_edi_viettel_pos/static/src/overrides/
// (Odoo 20 @ 67611077d3ee). The OWL components cannot run here; each override
// is reduced to the decision it makes.

describe('isVietnamCompany (pos_store.js:7-9)', () => {
  test('is true only for VN', () => {
    expect(isVietnamCompany('VN')).toBe(true);
    expect(isVietnamCompany('US')).toBe(false);
    expect(isVietnamCompany(null)).toBe(false);
  });
});

describe('orderValidationError (order_payment_validation.js:9-25)', () => {
  const base = {
    fiscalCountryCode: 'VN',
    toInvoice: true,
    autoSendToSinvoice: true,
    isVnEdiPosApplicable: false,
  };

  test('asks for a symbol when auto-send has none', () => {
    expect(orderValidationError(base)).toEqual({
      title: 'Configuration Error',
      body: "Set a POS Symbol or disable 'Auto-send to SInvoice.'",
    });
  });

  test('accepts an applicable symbol', () => {
    expect(orderValidationError({ ...base, isVnEdiPosApplicable: true })).toBeNull();
  });

  test('accepts when auto-send is off', () => {
    expect(orderValidationError({ ...base, autoSendToSinvoice: false })).toBeNull();
  });

  test('accepts when the order is not invoiced', () => {
    expect(orderValidationError({ ...base, toInvoice: false })).toBeNull();
  });

  test('accepts outside Vietnam', () => {
    expect(orderValidationError({ ...base, fiscalCountryCode: 'US' })).toBeNull();
  });
});

describe('finalizeValidationError (order_payment_validation.js:26-43)', () => {
  const base = {
    fiscalCountryCode: 'VN',
    autoSendToSinvoice: true,
    toInvoice: true,
    sinvoiceState: 'ready_to_send',
    networkWarningTriggered: false,
    isOnline: true,
  };

  test('warns when the invoice is still ready to send and the network is fine but unwarned', () => {
    expect(finalizeValidationError(base)).toEqual({
      title: 'SInvoice Error',
      body: 'SInvoice transmission failed. Please check the backend for details and retry.',
    });
  });

  test('stays quiet once the network warning was already shown', () => {
    expect(finalizeValidationError({ ...base, networkWarningTriggered: true })).toBeNull();
  });

  test('warns while offline even after a warning', () => {
    expect(
      finalizeValidationError({
        ...base,
        networkWarningTriggered: true,
        isOnline: false,
      }),
    ).not.toBeNull();
  });

  test('stays quiet once the invoice was sent', () => {
    expect(finalizeValidationError({ ...base, sinvoiceState: 'sent' })).toBeNull();
  });

  test('stays quiet when the order is not invoiced', () => {
    expect(finalizeValidationError({ ...base, toInvoice: false })).toBeNull();
  });

  test('stays quiet outside Vietnam', () => {
    expect(finalizeValidationError({ ...base, fiscalCountryCode: 'US' })).toBeNull();
  });
});

describe('shouldDownloadInvoice (order_payment_validation.js:44-53)', () => {
  test('blocks the download when the SInvoice PDF is missing', () => {
    expect(
      shouldDownloadInvoice({
        fiscalCountryCode: 'VN',
        autoSendToSinvoice: true,
        hasSinvoicePdf: false,
      }),
    ).toBe(false);
  });

  test('defers to the base when the PDF exists', () => {
    expect(
      shouldDownloadInvoice({
        fiscalCountryCode: 'VN',
        autoSendToSinvoice: true,
        hasSinvoicePdf: true,
      }),
    ).toBeNull();
  });

  test('defers to the base outside Vietnam', () => {
    expect(
      shouldDownloadInvoice({
        fiscalCountryCode: 'US',
        autoSendToSinvoice: true,
        hasSinvoicePdf: false,
      }),
    ).toBeNull();
  });
});

describe('invoiceButtonCommandName (invoice_button.js:23-32)', () => {
  const base = {
    fiscalCountryCode: 'VN',
    autoSendToSinvoice: true,
    isAlreadyInvoiced: true,
    baseCommandName: 'Print Receipt',
  };

  test('prints the tax invoice in Vietnam with auto-send', () => {
    expect(invoiceButtonCommandName(base)).toBe('Print Tax Invoice');
  });

  test('keeps the base name when not invoiced yet', () => {
    expect(invoiceButtonCommandName({ ...base, isAlreadyInvoiced: false })).toBe('Print Receipt');
  });

  test('keeps the base name outside Vietnam', () => {
    expect(invoiceButtonCommandName({ ...base, fiscalCountryCode: 'US' })).toBe('Print Receipt');
  });
});

describe('shouldFetchInvoiceFiles (invoice_button.js:6-22)', () => {
  const base = {
    fiscalCountryCode: 'VN',
    sinvoiceState: 'sent',
    hasSinvoicePdf: false,
    accountMoveId: 5,
  };

  test('fetches the files of a sent invoice without PDF', () => {
    expect(shouldFetchInvoiceFiles(base)).toBe(true);
  });

  test('does not fetch when the PDF is already stored', () => {
    expect(shouldFetchInvoiceFiles({ ...base, hasSinvoicePdf: true })).toBe(false);
  });

  test('does not fetch when the invoice was not sent', () => {
    expect(shouldFetchInvoiceFiles({ ...base, sinvoiceState: 'ready_to_send' })).toBe(false);
  });

  test('does not fetch without an account move', () => {
    expect(shouldFetchInvoiceFiles({ ...base, accountMoveId: false })).toBe(false);
  });

  test('does not fetch outside Vietnam', () => {
    expect(shouldFetchInvoiceFiles({ ...base, fiscalCountryCode: 'US' })).toBe(false);
  });
});

describe('shouldPromptRefundReason (payment_screen.js:10-26)', () => {
  const base = {
    fiscalCountryCode: 'VN',
    autoSendToSinvoice: true,
    toInvoice: false,
    hasRefundLine: true,
  };

  test('prompts for the reason of an uninvoiced refund', () => {
    expect(shouldPromptRefundReason(base)).toBe(true);
  });

  test('does not prompt when already invoicing', () => {
    expect(shouldPromptRefundReason({ ...base, toInvoice: true })).toBe(false);
  });

  test('does not prompt for a non-refund order', () => {
    expect(shouldPromptRefundReason({ ...base, hasRefundLine: false })).toBe(false);
  });

  test('does not prompt when auto-send is off', () => {
    expect(shouldPromptRefundReason({ ...base, autoSendToSinvoice: false })).toBe(false);
  });

  test('does not prompt outside Vietnam', () => {
    expect(shouldPromptRefundReason({ ...base, fiscalCountryCode: 'US' })).toBe(false);
  });
});

describe('shouldInvoiceRefund (payment_screen.js:27-35)', () => {
  test('resets the base auto-invoice for a Vietnamese refund', () => {
    expect(
      shouldInvoiceRefund({
        fiscalCountryCode: 'VN',
        isRefund: true,
        baseShouldInvoice: true,
      }),
    ).toBe(false);
  });

  test('keeps the base for a non-refund order', () => {
    expect(
      shouldInvoiceRefund({
        fiscalCountryCode: 'VN',
        isRefund: false,
        baseShouldInvoice: true,
      }),
    ).toBe(true);
  });

  test('keeps the base outside Vietnam', () => {
    expect(
      shouldInvoiceRefund({
        fiscalCountryCode: 'US',
        isRefund: true,
        baseShouldInvoice: true,
      }),
    ).toBe(true);
  });
});

describe('refundOrderToInvoice (ticket_screen.js:7-12)', () => {
  test('disables invoicing on the refund order in Vietnam', () => {
    expect(refundOrderToInvoice('VN')).toBe(false);
  });

  test('leaves the value unchanged outside Vietnam', () => {
    expect(refundOrderToInvoice('US')).toBeNull();
  });
});

describe('invoiceButtonDisabled (payment_screen.xml:4-6)', () => {
  test('disables outside Vietnam when the refunded order was invoiced', () => {
    expect(
      invoiceButtonDisabled({
        fiscalCountryCode: 'US',
        firstLineRefundedOrderIsToInvoice: true,
      }),
    ).toBe(true);
  });

  test('never disables in Vietnam', () => {
    expect(
      invoiceButtonDisabled({
        fiscalCountryCode: 'VN',
        firstLineRefundedOrderIsToInvoice: true,
      }),
    ).toBe(false);
  });

  test('stays enabled when the refunded order was not invoiced', () => {
    expect(
      invoiceButtonDisabled({
        fiscalCountryCode: 'US',
        firstLineRefundedOrderIsToInvoice: false,
      }),
    ).toBe(false);
  });
});
