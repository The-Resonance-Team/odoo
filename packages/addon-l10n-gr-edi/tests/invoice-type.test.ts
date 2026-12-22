import { describe, expect, test } from 'bun:test';

import {
  availableInvoiceType,
  blocksResetToDraft,
  defaultPaymentMethod,
  eligibleForMydata,
  invoiceType,
  mydataEnableFlags,
  needInvoiceFields,
  needUblCiiXml,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_move.py and the
// expectations of tests/test_mydata_invoice.py (Odoo 20).

describe('availableInvoiceType (account_move.py:183-191)', () => {
  test('sale documents get the income types (Odoo test)', () => {
    expect(availableInvoiceType(true, false)).toBe(
      '1.1,1.2,1.3,1.4,1.5,1.6,2.1,2.2,2.3,2.4,3.1,3.2,5.1,5.2,' +
        '6.1,6.2,7.1,8.1,8.2,11.1,11.2,11.3,11.4,11.5,17.3,17.4',
    );
  });

  test('purchase documents get the expense types', () => {
    expect(availableInvoiceType(false, true)).toBe(
      '1.1,1.4,1.5,1.6,2.1,2.4,3.1,3.2,5.1,5.2,7.1,8.1,8.2,13.1,13.2,13.3,' +
        '13.4,13.30,13.31,14.1,14.2,14.3,14.4,14.5,14.30,14.31,15.1,16.1,' +
        '17.1,17.2,17.5,17.6',
    );
  });

  test('entries get nothing', () => {
    expect(availableInvoiceType(false, false)).toBe('');
  });
});

describe('invoiceType (account_move.py:193-216)', () => {
  const base = {
    countryCode: 'GR',
    moveType: 'out_invoice',
    isRefund: false,
  };

  test('customer invoices default to 1.1, others to 13.1', () => {
    expect(invoiceType(base)).toBe('1.1');
    expect(invoiceType({ ...base, moveType: 'in_invoice' })).toBe('13.1');
    expect(invoiceType({ ...base, moveType: 'out_receipt' })).toBe('13.1');
  });

  test('refunds are 5.1 when correlated and 5.2 otherwise', () => {
    expect(invoiceType({ ...base, moveType: 'out_refund', isRefund: true })).toBe('5.2');
    expect(
      invoiceType({ ...base, moveType: 'out_refund', isRefund: true, hasCorrelation: true }),
    ).toBe('5.1');
  });

  test('an existing type is kept, and entries have none', () => {
    expect(invoiceType({ ...base, currentInvType: '2.1' })).toBe('2.1');
    expect(invoiceType({ ...base, moveType: 'entry' })).toBeNull();
  });

  test('a fiscal-position preference overrides the default when available', () => {
    expect(
      invoiceType({
        ...base,
        availableInvType: '1.1,2.1',
        fiscalPositionPreferredInvTypes: ['11.1', '2.1'],
      }),
    ).toBe('2.1');
    expect(
      invoiceType({
        ...base,
        availableInvType: '1.1,2.1',
        fiscalPositionPreferredInvTypes: ['11.1'],
      }),
    ).toBe('1.1');
  });

  test('non-Greek companies have no type', () => {
    expect(invoiceType({ ...base, countryCode: 'FR' })).toBeNull();
  });
});

describe('needInvoiceFields (account_move.py:218-226)', () => {
  test('correlated invoices are needed for correlate types on sales', () => {
    expect(needInvoiceFields('5.1', true).needCorrelated).toBe(true);
    expect(needInvoiceFields('5.1', false).needCorrelated).toBe(false);
    expect(needInvoiceFields('1.1', true).needCorrelated).toBe(false);
  });

  test('the payment method is needed for every type but 17.3/17.4', () => {
    expect(needInvoiceFields('1.1', true).needPaymentMethod).toBe(true);
    expect(needInvoiceFields('17.3', true).needPaymentMethod).toBe(false);
    expect(needInvoiceFields('17.4', true).needPaymentMethod).toBe(false);
  });
});

describe('defaultPaymentMethod (account_move.py:171-179)', () => {
  test('Greek moves default to 1 and keep a value', () => {
    expect(defaultPaymentMethod('GR', null)).toBe('1');
    expect(defaultPaymentMethod('GR', '5')).toBe('5');
  });

  test('other countries clear it', () => {
    expect(defaultPaymentMethod('FR', '5')).toBeNull();
  });
});

describe('eligibleForMydata (account_move.py:230-236)', () => {
  test('needs a Greek company and a posted move', () => {
    expect(eligibleForMydata('GR', 'posted')).toBe(true);
    expect(eligibleForMydata('GR', 'draft')).toBe(false);
    expect(eligibleForMydata('FR', 'posted')).toBe(false);
  });
});

describe('mydataEnableFlags (account_move.py:150-169)', () => {
  const base = {
    countryCode: 'GR',
    state: 'posted',
    mydataState: null,
    isInvoice: true,
    isSale: true,
    isPurchase: false,
    mark: null,
  };

  test('a posted Greek invoice can be viewed and sent', () => {
    expect(mydataEnableFlags(base)).toEqual({
      enableViewMydata: true,
      enableSendInvoices: true,
      enableSendExpenseClassification: false,
    });
  });

  test('a sent invoice cannot be sent again', () => {
    expect(mydataEnableFlags({ ...base, mydataState: 'invoice_sent' }).enableSendInvoices).toBe(
      false,
    );
  });

  test('a fetched bill can send its classification once a mark exists', () => {
    const bill = { ...base, isSale: false, isPurchase: true, mydataState: 'bill_fetched' };
    expect(mydataEnableFlags(bill).enableSendExpenseClassification).toBe(false);
    expect(mydataEnableFlags({ ...bill, mark: '400' }).enableSendExpenseClassification).toBe(true);
  });

  test('viewing needs a Greek invoice, not a posted one', () => {
    expect(mydataEnableFlags({ ...base, state: 'draft' }).enableViewMydata).toBe(true);
    expect(mydataEnableFlags({ ...base, countryCode: 'FR' }).enableViewMydata).toBe(false);
    expect(mydataEnableFlags({ ...base, isInvoice: false }).enableViewMydata).toBe(false);
  });
});

describe('blocksResetToDraft (account_move.py:131-138)', () => {
  test('sent invoices and bills are blocked', () => {
    expect(blocksResetToDraft('invoice_sent')).toBe(true);
    expect(blocksResetToDraft('bill_sent')).toBe(true);
    expect(blocksResetToDraft('bill_fetched')).toBe(false);
    expect(blocksResetToDraft(null)).toBe(false);
  });
});

describe('needUblCiiXml (account_move.py:693-703)', () => {
  test('ubl_gr waits for the myDATA mark', () => {
    expect(needUblCiiXml('ubl_gr', null, true)).toBe(false);
    expect(needUblCiiXml('ubl_gr', '400', true)).toBe(true);
  });

  test('other formats and a false base answer keep the base behavior', () => {
    expect(needUblCiiXml('ubl_bis3', null, true)).toBe(true);
    expect(needUblCiiXml('ubl_gr', '400', false)).toBe(false);
  });
});
