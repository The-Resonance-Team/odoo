import { describe, expect, test } from 'bun:test';

import {
  INVOICE_UNAVAILABLE_MESSAGE,
  SIGN_IN_HINT_MESSAGE,
  ticketValidationLayout,
} from '@odoo/addon-l10n-ar-pos';

// Ported from odoo-old/addons/l10n_ar_pos/views/templates.xml:4-29
// (Odoo 20 @ 67611077d3ee): the t-if/t-elif decisions of the inherited
// ticket validation screen.

describe('ticket validation screen (templates.xml:4-29)', () => {
  test('an Argentine, not singly invoiced order hides the invoice button and the partner form', () => {
    expect(ticketValidationLayout({ companyCountryCode: 'AR', isSinglyInvoiced: false })).toEqual({
      showGetMyInvoice: false,
      showInvoiceUnavailable: true,
      showPortalDetails: false,
      showGetInfo: false,
      showSignIn: true,
    });
  });

  test('a singly invoiced Argentine order shows no warning', () => {
    expect(ticketValidationLayout({ companyCountryCode: 'AR', isSinglyInvoiced: true })).toEqual({
      showGetMyInvoice: false,
      showInvoiceUnavailable: false,
      showPortalDetails: false,
      showGetInfo: false,
      showSignIn: true,
    });
  });

  test('another or unset company keeps the invoice button and the partner form', () => {
    const expected = {
      showGetMyInvoice: true,
      showInvoiceUnavailable: false,
      showPortalDetails: true,
      showGetInfo: true,
      showSignIn: false,
    };
    expect(ticketValidationLayout({ companyCountryCode: 'UY', isSinglyInvoiced: false })).toEqual(
      expected,
    );
    expect(ticketValidationLayout({ companyCountryCode: null, isSinglyInvoiced: true })).toEqual(
      expected,
    );
  });

  test('the English template messages', () => {
    expect(INVOICE_UNAVAILABLE_MESSAGE).toBe(
      'Invoice not available. You can contact us for more info',
    );
    expect(SIGN_IN_HINT_MESSAGE).toBe('Please Sign in in order to save your contact info');
  });
});
