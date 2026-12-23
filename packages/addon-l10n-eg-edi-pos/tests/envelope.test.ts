import { describe, expect, test } from 'bun:test';

import {
  ETA_RECEIPT_SUBMITTED_MESSAGE,
  buildEtaEnvelope,
  buildEtaReceiptSubmission,
  etaJsonAttachmentName,
  etaJsonDownloadAction,
  etaResendNotification,
  type EtaReceipt,
} from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:111-166 and
// tests/test_envelope.py (Odoo 20 @ 67611077d3ee).

const receipt: EtaReceipt = {
  header: {
    dateTimeIssued: '2026-01-02T03:04:05Z',
    receiptNumber: 'POS/0001',
    uuid: 'uuid-1',
    currency: 'EGP',
    exchangeRate: 0,
    sOrderNameCode: 'Order 00001-001-0001',
    orderdeliveryMode: 'FC',
    grossWeight: 0,
    netWeight: 0,
    previousUUID: '',
  },
  documentType: { receiptType: 's', typeVersion: '1.2' },
  seller: {
    rin: '1',
    companyTradeName: 'Branch',
    branchCode: '0',
    branchAddress: {
      country: 'EG',
      governate: '',
      regionCity: '',
      street: '',
      buildingNumber: '',
      postalCode: '',
    },
    deviceSerialNumber: 'SN',
    activityCode: '8121',
  },
  buyer: { type: 'P', paymentNumber: '' },
  itemData: [],
  extraReceiptDiscountData: [],
  totalSales: 0,
  netAmount: 0,
  totalAmount: 0,
  taxTotals: [],
  paymentMethod: 'C',
  totalCommercialDiscount: 0,
};

describe('_l10n_eg_edi_pos_build_receipt_request (pos_order.py:111-122)', () => {
  test('wraps the payload with placeholder signatures and a bearer header', () => {
    expect(buildEtaReceiptSubmission(receipt, 'token-1')).toEqual({
      body: {
        receipts: [receipt],
        signatures: [{ signatureType: 'I', value: '' }],
      },
      header: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-1',
      },
    });
  });
});

describe('the send envelope (pos_order.py:95-97)', () => {
  test('pairs the request with the parsed response', () => {
    expect(buildEtaEnvelope(receipt, { acceptedDocuments: [] })).toEqual({
      request: receipt,
      response: { acceptedDocuments: [] },
    });
  });

  test('the chatter message of an accepted receipt is the Odoo text', () => {
    expect(ETA_RECEIPT_SUBMITTED_MESSAGE).toBe('Receipt submitted to ETA.');
  });
});

describe('_l10n_eg_edi_pos_get_json_attachment_name (pos_order.py:165-166)', () => {
  test('replaces every slash of the order name', () => {
    expect(etaJsonAttachmentName('Order 00001-001-0001')).toBe(
      'ereceipt_Order 00001-001-0001.json',
    );
    expect(etaJsonAttachmentName('POS/2026/00001')).toBe('ereceipt_POS_2026_00001.json');
  });
});

describe('download_l10n_eg_edi_pos_json_doc_file (pos_order.py:151-163)', () => {
  test('builds the attachment download URL with urlencode order', () => {
    expect(
      etaJsonDownloadAction({
        model: 'pos.order',
        id: 42,
        orderName: 'Order 00001-001-0001',
        hasJsonDocument: true,
      }),
    ).toEqual({
      type: 'ir.actions.act_url',
      url:
        '/web/content/?model=pos.order&id=42&field=l10n_eg_edi_pos_json_doc_file' +
        '&filename=ereceipt_Order+00001-001-0001.json&mimetype=application%2Fjson&download=true',
      target: 'new',
    });
  });

  test('nothing recorded yet is the Odoo user error', () => {
    expect(() =>
      etaJsonDownloadAction({
        model: 'pos.order',
        id: 42,
        orderName: 'Order 00001-001-0001',
        hasJsonDocument: false,
      }),
    ).toThrow('No ETA submission has been recorded yet for this receipt.');
  });
});

describe('action_l10n_eg_edi_pos_resend (pos_order.py:136-149)', () => {
  test('an error returns the sticky danger notification', () => {
    expect(etaResendNotification('Bad VAT')).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'danger',
        title: 'ETA Submission Failed',
        message: 'Bad VAT',
        sticky: true,
      },
    });
  });

  test('no error returns nothing', () => {
    expect(etaResendNotification('')).toBeNull();
  });
});
