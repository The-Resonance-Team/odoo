import { describe, expect, test } from 'bun:test';

import {
  applyPosBuyerInformation,
  posInvoiceLegalDocuments,
  sinvoiceFetchFilesStateError,
  type SinvoiceJsonValues,
} from '@odoo/addon-l10n-vn-edi-viettel-pos';

// Ported from odoo-old/addons/l10n_vn_edi_viettel_pos/models/account_move.py
// (Odoo 20 @ 67611077d3ee) and its tests/test_l10n_vn_edi_pos.py
// (test_fetch_invoice_files_not_sent_raises).

describe('posInvoiceLegalDocuments (account_move.py:9-16)', () => {
  const attachment = { name: 'sinvoice.pdf', raw: new Uint8Array([37, 80, 68, 70]) };

  test('returns the stored SInvoice PDF for a POS invoice', () => {
    expect(
      posInvoiceLegalDocuments({
        filetype: 'pdf',
        hasPosOrders: true,
        sinvoicePdfAttachment: attachment,
      }),
    ).toEqual([{ filename: 'sinvoice.pdf', filetype: 'pdf', content: attachment.raw }]);
  });

  test('falls back for a non-PDF request', () => {
    expect(
      posInvoiceLegalDocuments({
        filetype: 'xml',
        hasPosOrders: true,
        sinvoicePdfAttachment: attachment,
      }),
    ).toBeNull();
  });

  test('falls back when the invoice is not linked to POS orders', () => {
    expect(
      posInvoiceLegalDocuments({
        filetype: 'pdf',
        hasPosOrders: false,
        sinvoicePdfAttachment: attachment,
      }),
    ).toBeNull();
  });

  test('falls back when no SInvoice PDF is stored', () => {
    expect(
      posInvoiceLegalDocuments({
        filetype: 'pdf',
        hasPosOrders: true,
        sinvoicePdfAttachment: null,
      }),
    ).toBeNull();
  });
});

describe('applyPosBuyerInformation (account_move.py:18-24)', () => {
  function payload(): SinvoiceJsonValues {
    return {
      buyerInfo: {
        buyerName: 'Walk-in Customer',
        buyerAddressLine: '123 Street, Hanoi, Vietnam',
        buyerNotGetInvoice: 0,
      },
    };
  }

  test('drops the address and flags the walk-in customer', () => {
    const jsonValues = applyPosBuyerInformation({
      jsonValues: payload(),
      partnerIsWalkInCustomer: true,
    });
    expect(jsonValues.buyerInfo).toEqual({
      buyerName: 'Walk-in Customer',
      buyerNotGetInvoice: 1,
    });
    expect('buyerAddressLine' in jsonValues.buyerInfo!).toBe(false);
  });

  test('leaves other partners untouched', () => {
    const original = payload();
    const jsonValues = applyPosBuyerInformation({
      jsonValues: original,
      partnerIsWalkInCustomer: false,
    });
    expect(jsonValues).toBe(original);
    expect(jsonValues.buyerInfo?.buyerAddressLine).toBe('123 Street, Hanoi, Vietnam');
    expect(jsonValues.buyerInfo?.buyerNotGetInvoice).toBe(0);
  });

  test('raises like del when buyerInfo is missing', () => {
    expect(() =>
      applyPosBuyerInformation({ jsonValues: {}, partnerIsWalkInCustomer: true }),
    ).toThrow("KeyError: 'buyerInfo'");
  });

  test('raises like del when buyerAddressLine is missing', () => {
    expect(() =>
      applyPosBuyerInformation({
        jsonValues: { buyerInfo: { buyerName: 'Walk-in Customer' } },
        partnerIsWalkInCustomer: true,
      }),
    ).toThrow("KeyError: 'buyerAddressLine'");
  });
});

describe('sinvoiceFetchFilesStateError (account_move.py:26-31)', () => {
  test('allows fetching a sent invoice', () => {
    expect(sinvoiceFetchFilesStateError('sent')).toBeNull();
  });

  test('refuses an invoice that was not sent (test_fetch_invoice_files_not_sent_raises)', () => {
    expect(sinvoiceFetchFilesStateError('ready_to_send')).toBe(
      'Please send the invoice to SInvoice before fetching the tax invoice files.',
    );
  });

  test('refuses an unknown state', () => {
    expect(sinvoiceFetchFilesStateError(null)).toBe(
      'Please send the invoice to SInvoice before fetching the tax invoice files.',
    );
  });
});
