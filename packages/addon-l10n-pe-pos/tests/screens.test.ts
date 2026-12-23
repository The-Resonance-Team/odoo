import { describe, expect, test } from 'bun:test';

import { refundPartnerAction, shouldForceInvoice } from '@odoo/addon-l10n-pe-pos';

// Odoo 20 source:
// l10n_pe_pos/static/src/overrides/components/paymentt_screen/payment_screen.js:5-10
// and .../ticket_screen/ticket_screen.js:4-16.
describe('screen decisions', () => {
  test('a Peruvian company forces the invoice on the payment screen', () => {
    expect(shouldForceInvoice(true)).toBe(true);
    expect(shouldForceInvoice(false)).toBe(false);
  });

  test('outside Peru the ticket screen delegates to super', () => {
    expect(
      refundPartnerAction({
        isPeruvianCompany: false,
        partnerId: 7,
        destinationPartnerId: 5,
        consumidorFinalId: 9,
      }),
    ).toBe('super');
  });

  test('in Peru the partner is set when the destination has none', () => {
    expect(
      refundPartnerAction({
        isPeruvianCompany: true,
        partnerId: 7,
        destinationPartnerId: null,
        consumidorFinalId: 9,
      }),
    ).toBe('set-partner');
  });

  test('in Peru the partner is set when the destination is the final consumer', () => {
    expect(
      refundPartnerAction({
        isPeruvianCompany: true,
        partnerId: 7,
        destinationPartnerId: 9,
        consumidorFinalId: 9,
      }),
    ).toBe('set-partner');
  });

  test('in Peru a destination with another partner is left alone', () => {
    expect(
      refundPartnerAction({
        isPeruvianCompany: true,
        partnerId: 7,
        destinationPartnerId: 5,
        consumidorFinalId: 9,
      }),
    ).toBe('none');
  });

  test('no partner to apply does nothing', () => {
    expect(
      refundPartnerAction({
        isPeruvianCompany: true,
        partnerId: null,
        destinationPartnerId: null,
        consumidorFinalId: 9,
      }),
    ).toBe('none');
  });
});
