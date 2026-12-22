import { describe, expect, test } from 'bun:test';

import {
  cancelRequestPlan,
  collectEinvoiceAlerts,
  isContentComputed,
  isEinvoiceEligible,
  isInEdiApplicable,
  needCancelRequest,
  statusAfterDraft,
  statusAfterPost,
  type AddressCheckInput,
  type EdiValidationLine,
} from '@odoo/addon-l10n-in-edi';

// Ported from odoo-old/addons/l10n_in_edi/models/account_move.py:71-79,
// 144-190, 774-787, models/account_move_send.py:8-13, models/res_company.py:
// 82-100 and models/res_partner.py:36-58 (Odoo 20 @ 67611077d3ee).

describe('isContentComputed', () => {
  test('Indian sale move of a sale journal with the feature', () => {
    expect(
      isContentComputed({
        countryCode: 'IN',
        companyFeature: true,
        moveType: 'out_invoice',
        journalType: 'sale',
      }),
    ).toBe(true);
  });

  test('receipts are sale documents only when included', () => {
    expect(
      isContentComputed({
        countryCode: 'IN',
        companyFeature: true,
        moveType: 'out_receipt',
        journalType: 'sale',
      }),
    ).toBe(true);
  });

  test('each condition is required', () => {
    const valid = {
      countryCode: 'IN',
      companyFeature: true,
      moveType: 'out_invoice',
      journalType: 'sale',
    };
    expect(isContentComputed({ ...valid, countryCode: 'US' })).toBe(false);
    expect(isContentComputed({ ...valid, companyFeature: false })).toBe(false);
    expect(isContentComputed({ ...valid, moveType: 'in_invoice' })).toBe(false);
    expect(isContentComputed({ ...valid, journalType: 'purchase' })).toBe(false);
  });
});

describe('isEinvoiceEligible', () => {
  const valid = {
    companyFeature: true,
    journalType: 'sale',
    lines: [{ displayType: 'product', gstrSection: 'sale_b2b_regular' }],
  };

  test('an eligible product section makes the move eligible', () => {
    expect(isEinvoiceEligible(valid)).toBe(true);
  });

  test('non-product lines and ineligible sections do not count', () => {
    expect(
      isEinvoiceEligible({
        ...valid,
        lines: [{ displayType: 'tax', gstrSection: 'sale_b2b_regular' }],
      }),
    ).toBe(false);
    expect(
      isEinvoiceEligible({
        ...valid,
        lines: [{ displayType: 'product', gstrSection: 'sale_nil' }],
      }),
    ).toBe(false);
    expect(
      isEinvoiceEligible({ ...valid, lines: [{ displayType: 'product', gstrSection: null }] }),
    ).toBe(false);
    expect(isEinvoiceEligible({ ...valid, lines: [] })).toBe(false);
  });

  test('the feature and a sale journal are required', () => {
    expect(isEinvoiceEligible({ ...valid, companyFeature: false })).toBe(false);
    expect(isEinvoiceEligible({ ...valid, journalType: 'purchase' })).toBe(false);
  });

  test('every CRN/export/SEZ/cdnur section of the list is eligible', () => {
    for (const section of [
      'sale_exp_wp',
      'sale_sez_wop',
      'sale_deemed_export',
      'sale_cdnur_exp_wop',
    ]) {
      expect(
        isEinvoiceEligible({ ...valid, lines: [{ displayType: 'product', gstrSection: section }] }),
      ).toBe(true);
    }
  });
});

describe('isInEdiApplicable', () => {
  test('eligible, posted and not already sent', () => {
    expect(isInEdiApplicable({ eligible: true, state: 'posted', ediStatus: null })).toBe(true);
    expect(isInEdiApplicable({ eligible: true, state: 'posted', ediStatus: 'to_send' })).toBe(true);
  });

  test('sent, draft or ineligible moves are not applicable', () => {
    expect(isInEdiApplicable({ eligible: true, state: 'posted', ediStatus: 'sent' })).toBe(false);
    expect(isInEdiApplicable({ eligible: true, state: 'draft', ediStatus: null })).toBe(false);
    expect(isInEdiApplicable({ eligible: false, state: 'posted', ediStatus: null })).toBe(false);
  });
});

describe('needCancelRequest', () => {
  const valid = { countryCode: 'IN', forceCancel: false, isSaleDocument: true, ediStatus: 'sent' };

  test('Indian sale document with a sent e-invoice', () => {
    expect(needCancelRequest(valid)).toBe(true);
  });

  test('force cancel, other status, non-sale and non-Indian are excluded', () => {
    expect(needCancelRequest({ ...valid, forceCancel: true })).toBe(false);
    expect(needCancelRequest({ ...valid, ediStatus: 'to_send' })).toBe(false);
    expect(needCancelRequest({ ...valid, isSaleDocument: false })).toBe(false);
    expect(needCancelRequest({ ...valid, countryCode: 'US' })).toBe(false);
  });
});

describe('cancelRequestPlan', () => {
  test('the four branches of button_request_cancel', () => {
    expect(
      cancelRequestPlan({
        needCancelRequest: true,
        ediStatus: 'sent',
        hasReason: true,
        hasRemarks: true,
      }),
    ).toBe('cancel');
    expect(
      cancelRequestPlan({
        needCancelRequest: true,
        ediStatus: 'sent',
        hasReason: false,
        hasRemarks: true,
      }),
    ).toBe('wizard');
    expect(
      cancelRequestPlan({
        needCancelRequest: false,
        ediStatus: 'sent',
        hasReason: false,
        hasRemarks: false,
      }),
    ).toBe('force_cancel');
    expect(
      cancelRequestPlan({
        needCancelRequest: false,
        ediStatus: 'to_send',
        hasReason: false,
        hasRemarks: false,
      }),
    ).toBe('delegate');
  });
});

describe('status decisions', () => {
  test('posting only sets to_send when eligible', () => {
    expect(statusAfterPost(true)).toBe('to_send');
    expect(statusAfterPost(false)).toBeNull();
  });

  test('draft resets to_send but never sent/cancelled, and clears the error', () => {
    expect(statusAfterDraft({ status: 'to_send', hasError: true })).toEqual({
      status: null,
      error: null,
    });
    expect(statusAfterDraft({ status: 'sent', hasError: false })).toEqual({
      status: 'sent',
      error: null,
    });
    expect(statusAfterDraft({ status: 'cancelled', hasError: true })).toEqual({
      status: 'cancelled',
      error: null,
    });
  });
});

function address(overrides: Partial<AddressCheckInput> = {}): AddressCheckInput {
  return {
    name: 'Record',
    street: 'Street',
    zip: '360001',
    city: 'City',
    stateId: 1,
    countryId: 1,
    ...overrides,
  };
}

function validationLine(overrides: Partial<EdiValidationLine> = {}): EdiValidationLine {
  return {
    displayType: 'product',
    taxIds: [1],
    taxTypes: ['gst'],
    discount: 0,
    hsnCode: '111111',
    name: 'Line',
    productName: 'Product',
    priceSubtotal: 1000,
    ...overrides,
  };
}

describe('collectEinvoiceAlerts', () => {
  test('no alert when everything is valid', () => {
    expect(
      collectEinvoiceAlerts({
        companies: [address()],
        partners: [address()],
        lines: [validationLine()],
        invoiceNames: ['INV/1'],
      }),
    ).toEqual({});
  });

  test('company and partner address alerts with singular action text', () => {
    const alerts = collectEinvoiceAlerts({
      companies: [address({ name: 'Company A', street: null })],
      partners: [address({ name: 'Partner A', zip: null })],
      lines: [],
      invoiceNames: [],
    });
    expect(alerts).toEqual({
      l10n_in_edi_company_address_missing: {
        message:
          'Companies should have a complete address, verify their Street, City, State, Country and Zip code.',
        actionText: 'View Company A',
      },
      l10n_in_edi_partner_address_missing: {
        message:
          'Partners should have a complete address, verify their Street, City, State, Country and Zip code.',
        actionText: 'View Partner A',
      },
    });
  });

  test('several invalid records use the plural action text', () => {
    const alerts = collectEinvoiceAlerts({
      companies: [address({ street: null }), address({ city: null })],
      partners: [address({ zip: null }), address({ stateId: null })],
      lines: [],
      invoiceNames: [],
    });
    expect(alerts.l10n_in_edi_company_address_missing.actionText).toBe('View Companies');
    expect(alerts.l10n_in_edi_partner_address_missing.actionText).toBe('View Partners');
  });

  test('line and invoice-number alerts carry their level and text', () => {
    const alerts = collectEinvoiceAlerts({
      companies: [],
      partners: [],
      lines: [validationLine({ hsnCode: null }), validationLine({ discount: -1 })],
      invoiceNames: ['INV/1234567890123456'],
    });
    expect(alerts).toEqual({
      l10n_in_edi_invalid_hsn: {
        level: 'danger',
        message:
          'Missing or invalid HSN/SAC code: Ensure that invoice lines contain 4, 6 or 8 digits',
        actionText: 'View Invoice Line(s)',
      },
      l10n_in_edi_restrict_negative_discount_line: {
        level: 'warning',
        message: 'Negative discount is not allowed',
        actionText: 'View Invoice Line(s)',
      },
      l10n_in_edi_invalid_invoice_number: {
        message: 'Invoice number should not be more than 16 characters',
        actionText: 'View Invoices',
      },
    });
  });

  test('a 16-character invoice number is accepted', () => {
    const alerts = collectEinvoiceAlerts({
      companies: [],
      partners: [],
      lines: [],
      invoiceNames: ['1234567890123456'],
    });
    expect(alerts).toEqual({});
  });
});
