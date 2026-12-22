import { describe, expect, test } from 'bun:test';

import {
  planPaymentStatusSync,
  prepareDefaultReversalValues,
  prepareModifyValues,
  requiresTaxApproval,
  reversalInvoiceState,
  sinvoicePaymentStatus,
  taxApprovalError,
} from '../index';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
// action_l10n_vn_edi_update_payment_status (:284-334) and
// wizard/account_move_reversal.py (:27-78), with the reversal vectors of
// test_edi.py test_reverse_moves_with_c_symbol_approved/not_approved.

describe('sinvoicePaymentStatus (account_move.py:303-306)', () => {
  test("only 'Chưa thanh toán' is unpaid", () => {
    expect(sinvoicePaymentStatus({ result: [{ status: 'Chưa thanh toán' }] })).toBe('unpaid');
    expect(sinvoicePaymentStatus({ result: [{ status: 'Đã thanh toán' }] })).toBe('paid');
    expect(sinvoicePaymentStatus({ result: [{ status: 'anything else' }] })).toBe('paid');
  });

  test('no result keeps the unpaid default', () => {
    expect(sinvoicePaymentStatus(null)).toBe('unpaid');
    expect(sinvoicePaymentStatus({})).toBe('unpaid');
    expect(sinvoicePaymentStatus({ result: [] })).toBe('unpaid');
  });
});

describe('planPaymentStatusSync (account_move.py:312-321)', () => {
  test('Odoo paid and SInvoice unpaid marks it paid', () => {
    expect(planPaymentStatusSync({ odooPaymentState: 'paid', sinvoiceStatus: 'unpaid' })).toBe(
      'update',
    );
    expect(
      planPaymentStatusSync({ odooPaymentState: 'in_payment', sinvoiceStatus: 'unpaid' }),
    ).toBe('update');
  });

  test('Odoo unpaid and SInvoice paid cancels the status', () => {
    expect(planPaymentStatusSync({ odooPaymentState: 'not_paid', sinvoiceStatus: 'paid' })).toBe(
      'cancel',
    );
    expect(planPaymentStatusSync({ odooPaymentState: 'partial', sinvoiceStatus: 'paid' })).toBe(
      'cancel',
    );
  });

  test('already matching statuses do nothing', () => {
    expect(planPaymentStatusSync({ odooPaymentState: 'paid', sinvoiceStatus: 'paid' })).toBe(
      'none',
    );
    expect(planPaymentStatusSync({ odooPaymentState: 'not_paid', sinvoiceStatus: 'unpaid' })).toBe(
      'none',
    );
  });
});

const now = new Date('2024-01-01T10:00:00Z');
const agreementDate = new Date('2024-01-01T09:00:00Z');

describe('prepareDefaultReversalValues (account_move_reversal.py:27-38)', () => {
  test('an unsent invoice gets no values', () => {
    expect(
      prepareDefaultReversalValues({
        isSent: false,
        agreementName: null,
        agreementDate: null,
        adjustmentType: '1',
        now,
      }),
    ).toEqual({});
  });

  test('a sent invoice gets the agreement defaults', () => {
    expect(
      prepareDefaultReversalValues({
        isSent: true,
        agreementName: null,
        agreementDate: null,
        adjustmentType: '2',
        now,
      }),
    ).toEqual({
      l10n_vn_edi_agreement_document_name: 'NA',
      l10n_vn_edi_agreement_document_date: now,
      l10n_vn_edi_adjustment_type: '2',
    });
  });

  test('given agreement values are kept', () => {
    expect(
      prepareDefaultReversalValues({
        isSent: true,
        agreementName: 'N/A',
        agreementDate,
        adjustmentType: '1',
        now,
      }),
    ).toEqual({
      l10n_vn_edi_agreement_document_name: 'N/A',
      l10n_vn_edi_agreement_document_date: agreementDate,
      l10n_vn_edi_adjustment_type: '1',
    });
  });
});

describe('prepareModifyValues (account_move_reversal.py:40-51)', () => {
  test('an unsent or ready original gets no values', () => {
    for (const originState of [false, null, 'ready_to_send'] as const) {
      expect(
        prepareModifyValues({
          originState,
          agreementName: 'N/A',
          agreementDate,
          adjustmentType: '1',
          originId: 7,
          now,
        }),
      ).toEqual({});
    }
  });

  test('a sent original is pointed at by the replacement', () => {
    expect(
      prepareModifyValues({
        originState: 'sent',
        agreementName: 'N/A',
        agreementDate,
        adjustmentType: '1',
        originId: 7,
        now,
      }),
    ).toEqual({
      l10n_vn_edi_agreement_document_name: 'N/A',
      l10n_vn_edi_agreement_document_date: agreementDate,
      l10n_vn_edi_adjustment_type: '1',
      l10n_vn_edi_replacement_origin_id: 7,
    });
  });
});

describe('reverse_moves (account_move_reversal.py:53-78)', () => {
  test('only C symbols need tax approval', () => {
    expect(requiresTaxApproval('C24TUT')).toBe(true);
    expect(requiresTaxApproval('K24TUT')).toBe(false);
    expect(requiresTaxApproval(null)).toBe(false);
  });

  test('an approved invoice may be adjusted', () => {
    expect(
      taxApprovalError({
        moveName: 'INV/2024/0001',
        hasResult: true,
        exchangeStatus: 'INVOICE_HAS_CODE_APPROVED',
      }),
    ).toBeNull();
  });

  test('an unapproved invoice is refused with Odoo message', () => {
    expect(
      taxApprovalError({
        moveName: 'INV/2024/0001',
        hasResult: true,
        exchangeStatus: 'INVOICE_HAS_CODE_NOT_APPROVED',
      }),
    ).toBe(
      'You cannot adjust/replace invoice INV/2024/0001, it has not been approved by the tax authorities.\n' +
        'Please cancel/reverse it and create a new invoice instead.',
    );
  });

  test('a missing result is not checked', () => {
    expect(taxApprovalError({ moveName: 'INV/2024/0001', hasResult: false })).toBeNull();
  });

  test('the original is tagged replaced or adjusted', () => {
    expect(reversalInvoiceState(true)).toBe('replaced');
    expect(reversalInvoiceState(false)).toBe('adjusted');
  });
});
