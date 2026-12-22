import { describe, expect, test } from 'bun:test';

import {
  SaError,
  computeInvoiceType,
  computeShowDeliveryDate,
  computeShowL10nSaReason,
  debitNoteValues,
  formatConfirmationDatetimeInRiyadh,
  gccInvoiceTitle,
  getL10nSaTotals,
  invoiceReportXmlid,
  isPhase1ApplicableForMove,
  isZatcaLegal,
  normalizeConfirmationDatetime,
  postWriteValues,
  renormalizeOnInvoiceDateWrite,
  reversalValues,
} from '@odoo/addon-l10n-sa';

// Ported from odoo-old/addons/l10n_sa/models/account_move.py (Odoo 20 @
// 67611077d3ee); the datetime vectors are the three frozen-time tests of
// tests/test_account_move.py.
const utc = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(Date.UTC(y, m - 1, d, h, min));
const date = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

describe('_get_normalized_l10n_sa_confirmation_datetime (account_move.py:96-105)', () => {
  test('rejects an invoice date after today in Asia/Riyadh', () => {
    let thrown: unknown;
    try {
      normalizeConfirmationDatetime(date(2026, 6, 16), null, utc(2026, 6, 15, 14));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(SaError);
    expect((thrown as SaError).kind).toBe('user');
    expect((thrown as SaError).code).toBe('future_invoice_date');
    expect((thrown as SaError).message).toBe(
      'Please set the Invoice Date to be either less than or equal to today as per the Asia/Riyadh time zone, since ZATCA does not allow future-dated invoicing.',
    );
  });

  test('a past date keeps the current Riyadh time of day', () => {
    // now 14:00 UTC = 17:00 SA; 2026-06-14 17:00 SA = 14:00 UTC.
    expect(normalizeConfirmationDatetime(date(2026, 6, 14), null, utc(2026, 6, 15, 14))).toEqual(
      utc(2026, 6, 14, 14),
    );
  });

  test('today is capped at now when the requested time is later', () => {
    // now 23:00 UTC = 2026-06-16 02:00 SA; 05:00 SA is later, so the cap is now.
    expect(
      normalizeConfirmationDatetime(
        date(2026, 6, 16),
        { hour: 5, minute: 0, second: 0 },
        utc(2026, 6, 15, 23),
      ),
    ).toEqual(utc(2026, 6, 15, 23));
  });

  test('today keeps an earlier requested time', () => {
    // 10:00 SA = 07:00 UTC on the same day.
    expect(
      normalizeConfirmationDatetime(
        date(2026, 6, 15),
        { hour: 10, minute: 0, second: 0 },
        utc(2026, 6, 15, 14),
      ),
    ).toEqual(utc(2026, 6, 15, 7));
  });
});

describe('get_l10n_sa_confirmation_datetime_sa_tz (account_move.py:80-82)', () => {
  test('formats the UTC instant in Riyadh with the Odoo pattern', () => {
    expect(formatConfirmationDatetimeInRiyadh(utc(2026, 6, 15, 14))).toBe('2026-06-15\n17:00:00');
  });
});

describe('write() renormalization (account_move.py:107-115)', () => {
  test('keeps the stored Riyadh time of day and normalizes against the new invoice date', () => {
    expect(
      renormalizeOnInvoiceDateWrite({
        confirmationDatetime: utc(2026, 6, 15, 14),
        invoiceDate: date(2026, 6, 14),
        now: utc(2026, 6, 15, 14),
      }),
    ).toEqual(utc(2026, 6, 14, 14));
  });

  test('does nothing without a stored confirmation datetime', () => {
    expect(
      renormalizeOnInvoiceDateWrite({
        confirmationDatetime: null,
        invoiceDate: date(2026, 6, 14),
        now: utc(2026, 6, 15, 14),
      }),
    ).toBeNull();
  });
});

describe('_post (account_move.py:68-78)', () => {
  test('fills a missing confirmation datetime and delivery date', () => {
    const invoiceDate = date(2026, 6, 14);
    expect(
      postWriteValues({
        countryCode: 'SA',
        isSaleDocument: true,
        confirmationDatetime: null,
        deliveryDate: null,
        invoiceDate,
        now: utc(2026, 6, 15, 14),
      }),
    ).toEqual({ confirmationDatetime: utc(2026, 6, 14, 14), deliveryDate: invoiceDate });
  });

  test('keeps existing values and ignores non-Saudi or non-sale moves', () => {
    const base = {
      confirmationDatetime: utc(2026, 6, 14, 10),
      deliveryDate: date(2026, 6, 13),
      invoiceDate: date(2026, 6, 14),
      now: utc(2026, 6, 15, 14),
    };
    expect(postWriteValues({ ...base, countryCode: 'SA', isSaleDocument: true })).toEqual({});
    expect(
      postWriteValues({
        ...base,
        countryCode: 'AE',
        isSaleDocument: true,
        confirmationDatetime: null,
        deliveryDate: null,
      }),
    ).toEqual({});
    expect(
      postWriteValues({
        ...base,
        countryCode: 'SA',
        isSaleDocument: false,
        confirmationDatetime: null,
        deliveryDate: null,
      }),
    ).toEqual({});
  });
});

describe('_compute_l10n_sa_invoice_type (account_move.py:24-30)', () => {
  const base = {
    countryCode: 'SA',
    isSaleDocument: true,
    state: 'draft',
    currentInvoiceType: null,
    commercialPartnerIsCompany: true,
  };

  test('a company customer gets a tax invoice, an individual a simplified one', () => {
    expect(computeInvoiceType(base)).toBe('tax');
    expect(computeInvoiceType({ ...base, commercialPartnerIsCompany: false })).toBe('simplified');
  });

  test('draft recomputes, posted keeps an existing value', () => {
    expect(computeInvoiceType({ ...base, state: 'posted', currentInvoiceType: 'simplified' })).toBe(
      'simplified',
    );
    expect(computeInvoiceType({ ...base, state: 'posted', currentInvoiceType: null })).toBe('tax');
    expect(computeInvoiceType({ ...base, state: 'draft', currentInvoiceType: 'simplified' })).toBe(
      'tax',
    );
  });

  test('is null outside Saudi Arabia or for non-sale documents', () => {
    expect(computeInvoiceType({ ...base, countryCode: 'AE' })).toBeNull();
    expect(computeInvoiceType({ ...base, isSaleDocument: false })).toBeNull();
  });
});

describe('invoice display decisions', () => {
  test('_get_name_invoice_report (account_move.py:32-37)', () => {
    expect(invoiceReportXmlid('SA')).toBe('l10n_sa.l10n_sa_report_invoice_document');
    expect(invoiceReportXmlid('AE')).toBeNull();
  });

  test('_l10n_gcc_get_invoice_title (account_move.py:39-47)', () => {
    expect(gccInvoiceTitle({ companyCountryCode: 'SA', invoiceType: 'simplified' })).toBe(
      'Simplified Tax Invoice',
    );
    expect(gccInvoiceTitle({ companyCountryCode: 'SA', invoiceType: 'tax' })).toBe('Tax Invoice');
    expect(gccInvoiceTitle({ companyCountryCode: 'AE', invoiceType: 'tax' })).toBeNull();
  });

  test('_compute_show_delivery_date (account_move.py:55-60)', () => {
    expect(computeShowDeliveryDate({ countryCode: 'SA', isSaleDocument: true })).toBe(true);
    expect(computeShowDeliveryDate({ countryCode: 'SA', isSaleDocument: false })).toBe(false);
    expect(computeShowDeliveryDate({ countryCode: 'AE', isSaleDocument: true })).toBeNull();
  });

  test('_compute_show_l10n_sa_reason (account_move.py:63-66)', () => {
    expect(
      computeShowL10nSaReason({ countryCode: 'SA', moveType: 'out_refund', debitOriginId: null }),
    ).toBe(true);
    expect(
      computeShowL10nSaReason({ countryCode: 'SA', moveType: 'out_invoice', debitOriginId: 7 }),
    ).toBe(true);
    expect(
      computeShowL10nSaReason({ countryCode: 'SA', moveType: 'out_invoice', debitOriginId: null }),
    ).toBe(false);
    expect(
      computeShowL10nSaReason({ countryCode: 'AE', moveType: 'out_refund', debitOriginId: null }),
    ).toBe(false);
  });
});

describe('totals, legal check and Phase 1 applicability', () => {
  test('_get_l10n_sa_totals (account_move.py:84-89)', () => {
    expect(getL10nSaTotals({ amountTotalSigned: 1150.5, amountTaxSigned: 150.08 })).toEqual({
      totalAmount: 1150.5,
      totalTax: 150.08,
    });
  });

  test('_l10n_sa_is_legal (account_move.py:91-94)', () => {
    const base = { companyCountryCode: 'SA', state: 'posted', qrCodeStr: 'QR' };
    expect(isZatcaLegal(base)).toBe(true);
    expect(isZatcaLegal({ ...base, companyCountryCode: 'AE' })).toBe(false);
    expect(isZatcaLegal({ ...base, state: 'draft' })).toBe(false);
    expect(isZatcaLegal({ ...base, qrCodeStr: null })).toBe(false);
  });

  test('_l10n_sa_is_phase_1_applicable requires a posted move (account_move.py:50-52)', () => {
    const base = {
      countryCode: 'SA',
      confirmationDatetime: utc(2026, 6, 15, 14),
      companyVat: '399999999900003',
      state: 'posted',
    };
    expect(isPhase1ApplicableForMove(base)).toBe(true);
    expect(isPhase1ApplicableForMove({ ...base, state: 'draft' })).toBe(false);
  });
});

describe('debit-note and reversal wizard values', () => {
  test('adds the ZATCA reason to the prepared values', () => {
    expect(debitNoteValues({ move_type: 'out_invoice' }, 'BR-KSA-17-reason-1')).toEqual({
      move_type: 'out_invoice',
      l10n_sa_reason: 'BR-KSA-17-reason-1',
    });
    expect(reversalValues({ move_type: 'out_refund' }, null)).toEqual({
      move_type: 'out_refund',
      l10n_sa_reason: null,
    });
  });
});
