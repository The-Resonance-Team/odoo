import { describe, expect, test } from 'bun:test';

import {
  PAYMENT_MEANS_CODE,
  ZATCA_DOCUMENT_TYPE,
  adjustmentReason,
  billingReference,
  defaultTransactionTypes,
  hasBillingReference,
  invoiceTypeCode,
  paymentMeansCode,
  paymentMeansNode,
  ublInvoiceTypeCode,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/account_move.py:7,24-30,
// 281-300 and account_edi_xml_ubl_21_zatca.py:63-95,
// zatca_ubl_mixin.py:21-27,372-389 and zatca_mixin.py:35-38.

describe('transaction types (account_move.py:24-30)', () => {
  test('a tax invoice to a foreign partner defaults to export', () => {
    expect(defaultTransactionTypes('DE', 'tax')).toEqual(['export']);
  });

  test('Saudi partners and simplified invoices have none', () => {
    expect(defaultTransactionTypes('SA', 'tax')).toEqual([]);
    expect(defaultTransactionTypes('DE', 'simplified')).toEqual([]);
  });
});

describe('ZATCA invoice type code (account_move.py:281-300)', () => {
  test('tax and simplified prefixes', () => {
    expect(invoiceTypeCode('tax', [])).toBe('0100000');
    expect(invoiceTypeCode('simplified', [])).toBe('0200000');
  });

  test('bits follow party, nominal, export, summary, self-bill', () => {
    expect(invoiceTypeCode('tax', ['export'])).toBe('0100100');
    expect(invoiceTypeCode('tax', ['party', 'nominal', 'export', 'summary', 'self_bill'])).toBe(
      '0111111',
    );
    expect(invoiceTypeCode('simplified', ['summary'])).toBe('0200010');
  });
});

describe('UBL InvoiceTypeCode (account_edi_xml_ubl_21_zatca.py:63-72)', () => {
  test('debit note, refund, downpayment, invoice', () => {
    expect(
      ublInvoiceTypeCode({ hasDebitOrigin: true, moveType: 'out_invoice', isDownpayment: false }),
    ).toBe(383);
    expect(
      ublInvoiceTypeCode({ hasDebitOrigin: false, moveType: 'out_refund', isDownpayment: false }),
    ).toBe(381);
    expect(
      ublInvoiceTypeCode({ hasDebitOrigin: false, moveType: 'out_invoice', isDownpayment: true }),
    ).toBe(386);
    expect(
      ublInvoiceTypeCode({ hasDebitOrigin: false, moveType: 'out_invoice', isDownpayment: false }),
    ).toBe(388);
  });
});

describe('billing reference (account_edi_xml_ubl_21_zatca.py:78-95)', () => {
  test('a refund references the reversed entry or the customer reference', () => {
    expect(
      billingReference({
        moveType: 'out_refund',
        hasDebitOrigin: false,
        reversedEntryName: 'INV/1',
      }),
    ).toEqual({ id: 'INV/1' });
    expect(
      billingReference({ moveType: 'out_refund', hasDebitOrigin: false, ref: 'REF-1' }),
    ).toEqual({ id: 'REF-1' });
  });

  test('a debit note references the original invoice', () => {
    expect(
      billingReference({
        moveType: 'out_invoice',
        hasDebitOrigin: true,
        debitOriginName: 'INV/2',
      }),
    ).toEqual({ id: 'INV/2' });
  });

  test('a regular invoice has none', () => {
    expect(billingReference({ moveType: 'out_invoice', hasDebitOrigin: false })).toBeNull();
  });
});

describe('billing reference check (account_move.py:161-167)', () => {
  test('a debit origin, a reversed entry or a reference', () => {
    expect(hasBillingReference({ hasDebitOrigin: true, hasReversedEntry: false })).toBe(true);
    expect(hasBillingReference({ hasDebitOrigin: false, hasReversedEntry: true })).toBe(true);
    expect(hasBillingReference({ hasDebitOrigin: false, hasReversedEntry: false, ref: 'R' })).toBe(
      true,
    );
    expect(hasBillingReference({ hasDebitOrigin: false, hasReversedEntry: false, ref: '' })).toBe(
      false,
    );
  });

  test('the ZATCA root document is always Invoice', () => {
    expect(ZATCA_DOCUMENT_TYPE).toBe('invoice');
  });
});

describe('adjustment reason (zatca_mixin.py:35-38)', () => {
  test('the readable reason when shown, the reference otherwise', () => {
    expect(
      adjustmentReason({
        showReason: true,
        reasonLabel: 'In case of goods or services refund',
        ref: 'X',
      }),
    ).toBe('In case of goods or services refund');
    expect(adjustmentReason({ showReason: false, reasonLabel: 'ignored', ref: 'X' })).toBe('X');
  });
});

describe('payment means (zatca_ubl_mixin.py:21-27,372-389)', () => {
  test('UN/ECE 4461 codes', () => {
    expect(PAYMENT_MEANS_CODE).toEqual({ bank: 42, card: 48, cash: 10, transfer: 30, unknown: 1 });
    expect(paymentMeansCode('bank')).toBe(42);
    expect(paymentMeansCode('card')).toBe(48);
    expect(paymentMeansCode('cash')).toBe(10);
    expect(paymentMeansCode('transfer')).toBe(30);
    expect(paymentMeansCode('unknown')).toBe(1);
    expect(paymentMeansCode('not-a-key')).toBe(1);
  });

  test('the node carries the list id and the instruction note', () => {
    expect(paymentMeansNode({ key: 'cash', instructionNote: 'Some reason' })).toEqual({
      code: 10,
      listId: 'UN/ECE 4461',
      instructionNote: 'Some reason',
    });
  });
});
