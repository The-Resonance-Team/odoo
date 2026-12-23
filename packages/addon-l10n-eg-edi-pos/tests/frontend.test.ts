import { describe, expect, test } from 'bun:test';

import {
  invoiceButtonBlocked,
  partnerSelectionBlocked,
  showEtaStatus,
  thresholdPartnerBlocked,
} from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/static/src/overrides/
// screens/ticket_screen.js:6-8, models/invoice_button.js:7-21,
// services/pos_store.js:7-16 and utils/order_payment_validation.js:7-37
// (Odoo 20 @ 67611077d3ee).

describe('TicketScreen.showEtaStatus (ticket_screen.js:6-8)', () => {
  test('follows the POS ETA flag', () => {
    expect(showEtaStatus(true)).toBe(true);
    expect(showEtaStatus(false)).toBe(false);
  });
});

describe('InvoiceButton.click guard (invoice_button.js:7-21)', () => {
  test('blocks invoicing until the order is sent', () => {
    expect(invoiceButtonBlocked({ etaEnabled: true, state: 'to_send' })).toBe(true);
    expect(invoiceButtonBlocked({ etaEnabled: true, state: 'rejected_test' })).toBe(true);
    expect(invoiceButtonBlocked({ etaEnabled: true, state: undefined })).toBe(true);
  });

  test('allows sent orders and does nothing when ETA is disabled', () => {
    expect(invoiceButtonBlocked({ etaEnabled: true, state: 'sent' })).toBe(false);
    expect(invoiceButtonBlocked({ etaEnabled: true, state: 'sent_test' })).toBe(false);
    expect(invoiceButtonBlocked({ etaEnabled: false, state: 'to_send' })).toBe(false);
  });
});

describe('PosStore.setPartnerToCurrentOrder guard (pos_store.js:7-16)', () => {
  test('blocks a company partner only when ETA is enabled', () => {
    expect(partnerSelectionBlocked({ etaEnabled: true, isCompany: true })).toBe(true);
    expect(partnerSelectionBlocked({ etaEnabled: true, isCompany: false })).toBe(false);
    expect(partnerSelectionBlocked({ etaEnabled: true, isCompany: null })).toBe(false);
    expect(partnerSelectionBlocked({ etaEnabled: false, isCompany: true })).toBe(false);
  });
});

describe('OrderPaymentValidation.isOrderValid guard (order_payment_validation.js:7-37)', () => {
  const base = {
    baseValid: true,
    fiscalCountryCode: 'EG',
    etaEnabled: true,
    amountTotal: 200000,
    threshold: 150000,
    partner: { name: 'Buyer', vat: '123456789' },
  };

  test('an EG order above the threshold needs a named partner with a VAT', () => {
    expect(thresholdPartnerBlocked(base)).toBe(false);
    expect(thresholdPartnerBlocked({ ...base, partner: null })).toBe(true);
    expect(thresholdPartnerBlocked({ ...base, partner: { name: '', vat: '1' } })).toBe(true);
    expect(thresholdPartnerBlocked({ ...base, partner: { name: 'Buyer', vat: '' } })).toBe(true);
  });

  test('below the threshold, outside EG, disabled ETA or an invalid base order is not blocked', () => {
    expect(thresholdPartnerBlocked({ ...base, amountTotal: 149999, partner: null })).toBe(false);
    expect(thresholdPartnerBlocked({ ...base, fiscalCountryCode: 'US', partner: null })).toBe(
      false,
    );
    expect(thresholdPartnerBlocked({ ...base, etaEnabled: false, partner: null })).toBe(false);
    expect(thresholdPartnerBlocked({ ...base, baseValid: false, partner: null })).toBe(false);
  });

  test('exactly the threshold blocks, and an unset threshold falls back to 0', () => {
    expect(thresholdPartnerBlocked({ ...base, amountTotal: 150000, partner: null })).toBe(true);
    expect(
      thresholdPartnerBlocked({ ...base, amountTotal: 0, threshold: undefined, partner: null }),
    ).toBe(true);
  });
});
