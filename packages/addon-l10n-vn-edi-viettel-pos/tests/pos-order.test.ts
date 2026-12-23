import { describe, expect, test } from 'bun:test';

import {
  hasSinvoicePdf,
  posOrderInvoiceContext,
  preparePosInvoiceVals,
  setupVnPosOrder,
  type PosSymbolRef,
} from '@odoo/addon-l10n-vn-edi-viettel-pos';

// Ported from odoo-old/addons/l10n_vn_edi_viettel_pos/models/pos_order.py and
// static/src/overrides/models/pos_order.js (Odoo 20 @ 67611077d3ee), plus the
// values asserted by tests/test_l10n_vn_edi_pos.py (test_default_symbol,
// test_pos_specific_symbol).

const CONFIG_SYMBOL: PosSymbolRef = { id: 12 };
const COMPANY_SYMBOL: PosSymbolRef = { id: 11 };

describe('hasSinvoicePdf (pos_order.py:13-16)', () => {
  test('is true when the move has a SInvoice PDF', () => {
    expect(hasSinvoicePdf({ sinvoicePdfFile: new Uint8Array([1]) })).toBe(true);
  });

  test('is false when the move has no SInvoice PDF', () => {
    expect(hasSinvoicePdf({ sinvoicePdfFile: false })).toBe(false);
  });
});

describe('posOrderInvoiceContext (pos_order.py:18-26)', () => {
  test('adds both context keys for a Vietnamese auto-sending config', () => {
    expect(posOrderInvoiceContext({ countryCode: 'VN', autoSendToSinvoice: true })).toEqual({
      generate_pdf: true,
      skip_fetch_sinvoice_files: true,
    });
  });

  test('keeps the base context when auto-send is off', () => {
    expect(posOrderInvoiceContext({ countryCode: 'VN', autoSendToSinvoice: false })).toBeNull();
  });

  test('keeps the base context outside Vietnam', () => {
    expect(posOrderInvoiceContext({ countryCode: 'US', autoSendToSinvoice: true })).toBeNull();
  });
});

describe('preparePosInvoiceVals (pos_order.py:28-49)', () => {
  const baseVals = { ref: 'Customer invoice from POS/0001' };

  test('uses the POS symbol when one is set on the config (test_pos_specific_symbol)', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: CONFIG_SYMBOL,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: 3,
      creditNoteReason: null,
    });
    expect(vals.l10n_vn_edi_invoice_symbol).toBe(12);
  });

  test('falls back to the company default symbol (test_default_symbol)', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: null,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: 3,
      creditNoteReason: null,
    });
    expect(vals.l10n_vn_edi_invoice_symbol).toBe(11);
  });

  test('adds no symbol when neither is configured', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: null,
      companyDefaultSymbol: null,
      amountTotal: 3,
      creditNoteReason: null,
    });
    expect(vals).toEqual(baseVals);
  });

  test('leaves the values untouched outside Vietnam', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'US',
      autoSendToSinvoice: true,
      configSymbol: CONFIG_SYMBOL,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: -3,
      creditNoteReason: 'Broken item',
    });
    expect(vals).toEqual(baseVals);
  });

  test('leaves the values untouched when auto-send is off', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'VN',
      autoSendToSinvoice: false,
      configSymbol: CONFIG_SYMBOL,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: -3,
      creditNoteReason: 'Broken item',
    });
    expect(vals).toEqual(baseVals);
  });

  test('marks a refund as a money adjustment and appends the reason', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: CONFIG_SYMBOL,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: -3,
      creditNoteReason: 'Broken item',
    });
    expect(vals.l10n_vn_edi_adjustment_type).toBe('1');
    expect(vals.ref).toBe('Customer invoice from POS/0001, Broken item');
  });

  test('keeps the ref when the refund has no reason', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: CONFIG_SYMBOL,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: -3,
      creditNoteReason: '',
    });
    expect(vals.l10n_vn_edi_adjustment_type).toBe('1');
    expect(vals.ref).toBe(baseVals.ref);
  });

  test('keeps the ref when there is no ref yet', () => {
    const vals = preparePosInvoiceVals({
      vals: {},
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: CONFIG_SYMBOL,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: -3,
      creditNoteReason: 'Broken item',
    });
    expect(vals.ref).toBeUndefined();
  });

  test('does not mark a positive total as an adjustment', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: CONFIG_SYMBOL,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: 3,
      creditNoteReason: 'Broken item',
    });
    expect(vals.l10n_vn_edi_adjustment_type).toBeUndefined();
    expect(vals.ref).toBe(baseVals.ref);
  });

  test('does not mark a refund when no symbol is configured', () => {
    const vals = preparePosInvoiceVals({
      vals: baseVals,
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: null,
      companyDefaultSymbol: null,
      amountTotal: -3,
      creditNoteReason: 'Broken item',
    });
    expect(vals.l10n_vn_edi_adjustment_type).toBeUndefined();
    expect(vals.ref).toBe(baseVals.ref);
  });

  test('does not mutate the base values', () => {
    const base = { ref: 'POS/0001' };
    preparePosInvoiceVals({
      vals: base,
      countryCode: 'VN',
      autoSendToSinvoice: true,
      configSymbol: CONFIG_SYMBOL,
      companyDefaultSymbol: COMPANY_SYMBOL,
      amountTotal: -3,
      creditNoteReason: 'Broken item',
    });
    expect(base).toEqual({ ref: 'POS/0001' });
  });
});

describe('setupVnPosOrder (pos_order.js:7-20)', () => {
  const defaultPartner = { id: 42, name: 'Walk-in Customer' };

  test('invoices by default and falls back to the default customer', () => {
    expect(
      setupVnPosOrder({
        fiscalCountryCode: 'VN',
        lines: [{}],
        toInvoice: undefined,
        partnerId: false,
        defaultPartner,
      }),
    ).toEqual({ toInvoice: true, partnerId: defaultPartner });
  });

  test('keeps an explicit to_invoice=false', () => {
    expect(
      setupVnPosOrder({
        fiscalCountryCode: 'VN',
        lines: [{}],
        toInvoice: false,
        partnerId: 7,
        defaultPartner,
      }),
    ).toEqual({ toInvoice: false, partnerId: 7 });
  });

  test('keeps the partner when one is set', () => {
    expect(
      setupVnPosOrder({
        fiscalCountryCode: 'VN',
        lines: [{}],
        toInvoice: true,
        partnerId: 7,
        defaultPartner,
      }).partnerId,
    ).toBe(7);
  });

  test('does not default to_invoice on a return order', () => {
    expect(
      setupVnPosOrder({
        fiscalCountryCode: 'VN',
        lines: [{ refundedOrderlineId: 3 }],
        toInvoice: undefined,
        partnerId: false,
        defaultPartner,
      }).toInvoice,
    ).toBeUndefined();
  });

  test('still falls back to the default customer on a return order', () => {
    expect(
      setupVnPosOrder({
        fiscalCountryCode: 'VN',
        lines: [{ refundedOrderlineId: 3 }],
        toInvoice: undefined,
        partnerId: false,
        defaultPartner,
      }).partnerId,
    ).toBe(defaultPartner);
  });

  test('does nothing outside Vietnam', () => {
    expect(
      setupVnPosOrder({
        fiscalCountryCode: 'US',
        lines: [{}],
        toInvoice: undefined,
        partnerId: false,
        defaultPartner,
      }),
    ).toEqual({ toInvoice: undefined, partnerId: false });
  });
});
