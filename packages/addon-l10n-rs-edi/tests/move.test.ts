import { describe, expect, test } from 'bun:test';

import {
  computeRsEdiIsEligible,
  computeRsTaxDateObligationsCode,
  computeShowDeliveryDate,
  computeShowResetToDraftButton,
  isSaleDocument,
  needsRsEdiUuid,
  rsEdiAttachmentValues,
  rsEdiDraftResetValues,
  rsEdiXmlAttachmentName,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_rs_edi/models/account_move.py.
// The XML attachment name is transcribed from the test fixture invoice name.

describe('sale document classification (account_move.py:7394-7401)', () => {
  test('only customer invoices and credit notes are sale documents', () => {
    expect(isSaleDocument('out_invoice')).toBe(true);
    expect(isSaleDocument('out_refund')).toBe(true);
    expect(isSaleDocument('in_invoice')).toBe(false);
    expect(isSaleDocument('in_refund')).toBe(false);
    expect(isSaleDocument('out_receipt')).toBe(false);
    expect(isSaleDocument('entry')).toBe(false);
  });
});

describe('_compute_l10n_rs_edi_is_eligible (account_move.py:83-87)', () => {
  test('a Serbian sale document with no state or a failed state is eligible', () => {
    expect(computeRsEdiIsEligible({ countryCode: 'RS', moveType: 'out_invoice' })).toBe(true);
    expect(computeRsEdiIsEligible({ countryCode: 'RS', moveType: 'out_refund', state: null })).toBe(
      true,
    );
    expect(
      computeRsEdiIsEligible({
        countryCode: 'RS',
        moveType: 'out_invoice',
        state: 'sending_failed',
      }),
    ).toBe(true);
  });

  test('a sent, foreign or purchase move is not eligible', () => {
    expect(
      computeRsEdiIsEligible({ countryCode: 'RS', moveType: 'out_invoice', state: 'sent' }),
    ).toBe(false);
    expect(computeRsEdiIsEligible({ countryCode: 'DE', moveType: 'out_invoice' })).toBe(false);
    expect(computeRsEdiIsEligible({ countryCode: 'RS', moveType: 'in_invoice' })).toBe(false);
  });
});

describe('_compute_l10n_rs_tax_date_obligations_code (account_move.py:89-93)', () => {
  test('Serbia defaults to 35 By Delivery Date', () => {
    expect(computeRsTaxDateObligationsCode('RS')).toBe('35');
  });

  test('any other country leaves the value untouched', () => {
    expect(computeRsTaxDateObligationsCode('DE')).toBeUndefined();
    expect(computeRsTaxDateObligationsCode(null)).toBeUndefined();
  });
});

describe('_compute_show_reset_to_draft_button (account_move.py:95-101)', () => {
  test('the button is hidden once the e-invoice was sent', () => {
    expect(computeShowResetToDraftButton(true, 'sent')).toBe(false);
    expect(computeShowResetToDraftButton(true, 'sending_failed')).toBe(true);
    expect(computeShowResetToDraftButton(true, undefined)).toBe(true);
    expect(computeShowResetToDraftButton(false, 'sent')).toBe(false);
  });
});

describe('_compute_l10n_rs_edi_uuid (account_move.py:103-107)', () => {
  test('an eligible move without a request id needs one', () => {
    expect(needsRsEdiUuid(true, null)).toBe(true);
    expect(needsRsEdiUuid(true, '')).toBe(true);
    expect(needsRsEdiUuid(true, 'existing')).toBe(false);
    expect(needsRsEdiUuid(false, null)).toBe(false);
  });
});

describe('_compute_show_delivery_date (account_move.py:75-81)', () => {
  test('an eligible move shows the delivery date', () => {
    expect(computeShowDeliveryDate(false, true)).toBe(true);
    expect(computeShowDeliveryDate(true, false)).toBe(true);
    expect(computeShowDeliveryDate(false, false)).toBe(false);
  });
});

describe('button_draft (account_move.py:109-115)', () => {
  test('resetting to draft clears the e-invoice error and state', () => {
    expect(rsEdiDraftResetValues()).toEqual({
      l10n_rs_edi_error: false,
      l10n_rs_edi_state: false,
    });
  });
});

describe('_l10n_rs_edi_get_xml_attachment_name (account_move.py:178-179)', () => {
  test('slashes become underscores before the edi suffix', () => {
    expect(rsEdiXmlAttachmentName('INV/2017/00001')).toBe('INV_2017_00001_edi.xml');
    expect(rsEdiXmlAttachmentName('RINV/2017/00001')).toBe('RINV_2017_00001_edi.xml');
    expect(rsEdiXmlAttachmentName('SIMPLE')).toBe('SIMPLE_edi.xml');
  });
});

describe('_l10n_rs_edi_get_attachment_values (account_move.py:164-176)', () => {
  test('the ir.attachment values keep the move as owner and the XML as raw data', () => {
    const xml = new Uint8Array([60, 73, 110, 118, 111, 105, 99, 101, 47, 62]);
    expect(
      rsEdiAttachmentValues({
        invoiceName: 'INV/2017/00001',
        moveType: 'out_invoice',
        companyId: 1,
        moveId: 42,
        resModel: 'account.move',
        xml,
      }),
    ).toEqual({
      name: 'INV_2017_00001_edi.xml',
      mimetype: 'application/xml',
      description: 'RS E-Invoice: out_invoice',
      company_id: 1,
      res_id: 42,
      res_model: 'account.move',
      res_field: 'l10n_rs_edi_attachment_file',
      raw: xml,
      type: 'binary',
    });
  });
});
