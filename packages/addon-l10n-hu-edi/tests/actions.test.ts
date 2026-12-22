import { describe, expect, test } from 'bun:test';

import {
  checkPostedIfActive,
  huChainBaseIds,
  huChainIndex,
  huChainInvoiceIds,
  huCurrencyRateDate,
  huEdiAttachmentFilename,
  huEdiOperationType,
  huExchangeRate,
  huNeedCancelRequest,
  huShowResetToDraft,
  validHuEdiActions,
  type HuMoveRef,
} from '@odoo/addon-l10n-hu-edi';

// Ported from odoo-old/addons/l10n_hu_edi/models/account_move.py (Odoo 20) and
// its tests (test_flows_mocked.py chain-index assertions, test_credit_debit_notes.py).

describe('_l10n_hu_edi_get_valid_actions (account_move.py:247-265)', () => {
  const base = { countryCode: 'HU', isSaleDocument: true, state: 'posted' };

  test('posted Hungarian sale document without NAV state can be uploaded', () => {
    expect(validHuEdiActions({ ...base })).toEqual(['upload']);
    expect(validHuEdiActions({ ...base, ediState: 'rejected' })).toEqual(['upload']);
    expect(validHuEdiActions({ ...base, ediState: 'cancelled' })).toEqual(['upload']);
  });

  test('a transaction code allows status queries and confirmed invoices can be cancelled', () => {
    expect(validHuEdiActions({ ...base, ediState: 'sent', transactionCode: 'ABC' })).toEqual([
      'query_status',
    ]);
    expect(validHuEdiActions({ ...base, ediState: 'confirmed', transactionCode: 'ABC' })).toEqual([
      'query_status',
      'request_cancel',
    ]);
    expect(validHuEdiActions({ ...base, ediState: 'confirmed_warning' })).toEqual([
      'request_cancel',
    ]);
  });

  test('an already processed flow yields the placeholder', () => {
    expect(validHuEdiActions({ ...base, ediState: 'sent' })).toEqual([true]);
  });

  test('other countries, purchase documents and unposted moves have no NAV flow', () => {
    expect(validHuEdiActions({ ...base, countryCode: 'DE' })).toEqual([]);
    expect(validHuEdiActions({ ...base, isSaleDocument: false })).toEqual([]);
    expect(validHuEdiActions({ ...base, state: 'draft' })).toEqual([]);
  });
});

describe('_compute_l10n_hu_edi_attachment_filename (account_move.py:163-167)', () => {
  test('ref first, then name, then nav30; slashes become underscores', () => {
    expect(huEdiAttachmentFilename({ ref: 'INV/2024/00001', name: 'B/1' })).toBe(
      'INV_2024_00001.xml',
    );
    expect(huEdiAttachmentFilename({ ref: null, name: 'B/1' })).toBe('B_1.xml');
    expect(huEdiAttachmentFilename({})).toBe('nav30.xml');
  });
});

describe('chain helpers', () => {
  // base 1 <- credit note 2 (reversal) <- debit note 3 (debit of 2)
  const moves: HuMoveRef[] = [
    { id: 1, reversalMoveIds: [2] },
    { id: 2, reversedEntryId: 1, debitOriginId: null, debitNoteIds: [3] },
    { id: 3, debitOriginId: 2 },
  ];

  test('_l10n_hu_get_chain_base walks modification origins (account_move.py:267-274)', () => {
    expect(huChainBaseIds([1], moves)).toEqual([1]);
    expect(huChainBaseIds([3], moves)).toEqual([1]);
    expect(huChainBaseIds([2, 3], moves)).toEqual([1]);
  });

  test('_l10n_hu_get_chain_invoices collects the whole chain (account_move.py:276-282)', () => {
    expect(huChainInvoiceIds([1], moves)).toEqual([1, 2, 3]);
    expect(huChainInvoiceIds([2], moves)).toEqual([2, 3]);
    expect(huChainInvoiceIds([3], moves)).toEqual([3]);
  });
});

describe('_l10n_hu_edi_get_operation_type (account_move.py:503-513)', () => {
  test('base invoice is CREATE', () => {
    expect(huEdiOperationType({ isBase: true, baseResidual: 0, modificationResiduals: [] })).toBe(
      'CREATE',
    );
  });

  test('fully reconciled modifications are STORNO', () => {
    expect(
      huEdiOperationType({ isBase: false, baseResidual: 0, modificationResiduals: [0, 0] }),
    ).toBe('STORNO');
  });

  test('otherwise MODIFY', () => {
    expect(
      huEdiOperationType({ isBase: false, baseResidual: 100, modificationResiduals: [0] }),
    ).toBe('MODIFY');
    expect(
      huEdiOperationType({ isBase: false, baseResidual: 0, modificationResiduals: [0, 5] }),
    ).toBe('MODIFY');
  });
});

describe('_l10n_hu_edi_set_chain_index (account_move.py:298-314)', () => {
  test('base invoice is -1', () => {
    expect(huChainIndex({ isBase: true, chainInvoices: [] })).toBe(-1);
  });

  test('first free index after the sent invoices', () => {
    expect(
      huChainIndex({ isBase: false, chainInvoices: [{ ediState: 'confirmed', chainIndex: -1 }] }),
    ).toBe(1);
    expect(
      huChainIndex({
        isBase: false,
        chainInvoices: [
          { ediState: 'confirmed', chainIndex: -1 },
          { ediState: 'confirmed', chainIndex: 1 },
        ],
      }),
    ).toBe(2);
  });

  test('rejected and cancelled invoices do not reserve an index', () => {
    expect(
      huChainIndex({
        isBase: false,
        chainInvoices: [
          { ediState: 'confirmed', chainIndex: -1 },
          { ediState: 'rejected', chainIndex: 0 },
        ],
      }),
    ).toBe(1);
  });

  test('the range(len) quirk leaves the index unset when every slot is taken', () => {
    expect(
      huChainIndex({ isBase: false, chainInvoices: [{ ediState: 'confirmed', chainIndex: 1 }] }),
    ).toBeUndefined();
    expect(
      huChainIndex({
        isBase: false,
        chainInvoices: [
          { ediState: 'confirmed', chainIndex: 1 },
          { ediState: 'confirmed', chainIndex: 2 },
        ],
      }),
    ).toBeUndefined();
  });
});

describe('state gates', () => {
  test('_need_cancel_request (account_move.py:175-178)', () => {
    expect(huNeedCancelRequest({ baseNeedCancel: true, ediState: null, debug: false })).toBe(true);
    expect(
      huNeedCancelRequest({ baseNeedCancel: false, ediState: 'confirmed', debug: false }),
    ).toBe(false);
    expect(huNeedCancelRequest({ baseNeedCancel: false, ediState: 'confirmed', debug: true })).toBe(
      true,
    );
    expect(
      huNeedCancelRequest({ baseNeedCancel: false, ediState: 'confirmed_warning', debug: true }),
    ).toBe(true);
    expect(huNeedCancelRequest({ baseNeedCancel: false, ediState: 'sent', debug: true })).toBe(
      false,
    );
  });

  test('_check_posted_if_active (account_move.py:119-125)', () => {
    expect(
      checkPostedIfActive({ state: 'draft', ediState: 'sent', invoiceName: 'INV/2024/00001' }),
    ).toBe(
      'Cannot reset to draft or cancel invoice INV/2024/00001 because an electronic document was already sent to NAV!',
    );
    expect(
      checkPostedIfActive({ state: 'cancel', ediState: 'confirmed', invoiceName: 'INV/1' }),
    ).not.toBeNull();
    expect(
      checkPostedIfActive({ state: 'draft', ediState: 'rejected', invoiceName: 'INV/1' }),
    ).toBeNull();
    expect(
      checkPostedIfActive({ state: 'draft', ediState: 'cancelled', invoiceName: 'INV/1' }),
    ).toBeNull();
    expect(
      checkPostedIfActive({ state: 'posted', ediState: 'sent', invoiceName: 'INV/1' }),
    ).toBeNull();
  });

  test('_compute_show_reset_to_draft_button (account_move.py:152-156)', () => {
    expect(huShowResetToDraft(true, null)).toBe(true);
    expect(huShowResetToDraft(true, 'rejected')).toBe(true);
    expect(huShowResetToDraft(true, 'sent')).toBe(false);
  });
});

describe('currency rate decisions', () => {
  test('_get_invoice_currency_rate_date (account_move.py:132-136,1164-1166)', () => {
    expect(
      huCurrencyRateDate({
        countryCode: 'HU',
        deliveryDate: '2024-01-15',
        invoiceDate: '2024-02-01',
        today: '2024-02-02',
      }),
    ).toBe('2024-01-15');
    expect(
      huCurrencyRateDate({
        countryCode: 'HU',
        deliveryDate: null,
        invoiceDate: '2024-02-01',
        today: '2024-02-02',
      }),
    ).toBe('2024-02-01');
    expect(
      huCurrencyRateDate({
        countryCode: 'DE',
        deliveryDate: '2024-01-15',
        invoiceDate: null,
        today: '2024-02-02',
      }),
    ).toBe('2024-02-02');
  });

  test('_l10n_hu_get_currency_rate (account_move.py:284-296)', () => {
    expect(
      huExchangeRate({
        companyCurrencyIsHuf: true,
        invoiceCurrencyRate: 0.5,
        invoiceToHufRate: 999,
      }),
    ).toBe(2);
    expect(
      huExchangeRate({
        companyCurrencyIsHuf: false,
        invoiceCurrencyRate: 0.5,
        invoiceToHufRate: 380.77,
      }),
    ).toBe(380.77);
  });
});
