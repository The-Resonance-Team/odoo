import { describe, expect, test } from 'bun:test';

import {
  ECPAY_INFO_ERROR_TITLE,
  ecpayAttachment,
  ecpayAttachmentName,
  ecpayJsonSource,
  ecpayWebServiceErrorTitle,
  extraEdiDefinitions,
  isTwEdiApplicable,
  isTwEdiIssueAllowanceApplicable,
  needEcpayFile,
  shouldRefreshEcpayInfo,
  type TwEdiMoveInput,
} from '@odoo/addon-l10n-tw-edi-ecpay';

const company = { merchantId: '1234', hashKey: 'key', hashIv: 'iv' };

const invoiceMove: TwEdiMoveInput = {
  moveType: 'out_invoice',
  state: 'posted',
  hasDebitOriginField: true,
  debitOriginId: false,
  fiscalCountryCode: 'TW',
  ediState: false,
  hasReversedEntry: false,
  company,
};

const allowanceMove: TwEdiMoveInput = {
  ...invoiceMove,
  moveType: 'out_refund',
  hasReversedEntry: true,
  reversedEntryEcpayInvoiceId: 'AB11100099',
  refundInvoiceNumber: false,
  refundState: false,
};

describe('isTwEdiApplicable', () => {
  test('a posted TW customer invoice with no EDI state and configured ECPay', () => {
    expect(isTwEdiApplicable(invoiceMove)).toBe(true);
  });

  test('each condition rejects the move', () => {
    expect(isTwEdiApplicable({ ...invoiceMove, moveType: 'out_refund' })).toBe(false);
    expect(isTwEdiApplicable({ ...invoiceMove, debitOriginId: 5 })).toBe(false);
    expect(
      isTwEdiApplicable({ ...invoiceMove, hasDebitOriginField: false, debitOriginId: 5 }),
    ).toBe(true);
    expect(isTwEdiApplicable({ ...invoiceMove, state: 'draft' })).toBe(false);
    expect(isTwEdiApplicable({ ...invoiceMove, fiscalCountryCode: 'VN' })).toBe(false);
    expect(isTwEdiApplicable({ ...invoiceMove, ediState: 'invoiced' })).toBe(false);
    expect(isTwEdiApplicable({ ...invoiceMove, company: { ...company, hashIv: false } })).toBe(
      false,
    );
  });
});

describe('isTwEdiIssueAllowanceApplicable', () => {
  test('a posted TW credit note on a sent invoice with no refund state', () => {
    expect(isTwEdiIssueAllowanceApplicable(allowanceMove)).toBe(true);
  });

  test('each condition rejects the move', () => {
    expect(isTwEdiIssueAllowanceApplicable({ ...allowanceMove, moveType: 'out_invoice' })).toBe(
      false,
    );
    expect(isTwEdiIssueAllowanceApplicable({ ...allowanceMove, state: 'draft' })).toBe(false);
    expect(isTwEdiIssueAllowanceApplicable({ ...allowanceMove, fiscalCountryCode: 'VN' })).toBe(
      false,
    );
    expect(isTwEdiIssueAllowanceApplicable({ ...allowanceMove, hasReversedEntry: false })).toBe(
      false,
    );
    expect(
      isTwEdiIssueAllowanceApplicable({ ...allowanceMove, reversedEntryEcpayInvoiceId: false }),
    ).toBe(false);
    expect(
      isTwEdiIssueAllowanceApplicable({ ...allowanceMove, refundInvoiceNumber: '202501' }),
    ).toBe(false);
    expect(isTwEdiIssueAllowanceApplicable({ ...allowanceMove, refundState: 'agreed' })).toBe(
      false,
    );
    expect(
      isTwEdiIssueAllowanceApplicable({
        ...allowanceMove,
        company: { ...company, merchantId: '' },
      }),
    ).toBe(false);
  });
});

describe('extraEdiDefinitions', () => {
  test('the two entries carry the Odoo labels and applicability', () => {
    const definitions = extraEdiDefinitions();
    expect(definitions.tw_ecpay_send.label).toBe('Send to Ecpay');
    expect(definitions.tw_ecpay_issue_allowance.label).toBe('Send to Ecpay (Issue Allowance)');
    expect(definitions.tw_ecpay_send.isApplicable(invoiceMove)).toBe(true);
    expect(definitions.tw_ecpay_send.isApplicable(allowanceMove)).toBe(false);
    expect(definitions.tw_ecpay_issue_allowance.isApplicable(allowanceMove)).toBe(true);
  });
});

describe('needEcpayFile', () => {
  test('format, manual method or an ECPay extra EDI', () => {
    const base = { sendingMethods: [], ecpayEnabled: true, extraEdis: [] };
    expect(needEcpayFile({ ...base, invoiceEdiFormat: 'tw_ecpay' })).toBe(true);
    expect(needEcpayFile({ ...base, invoiceEdiFormat: 'tw_ecpay', ecpayEnabled: false })).toBe(
      false,
    );
    expect(needEcpayFile({ ...base, invoiceEdiFormat: false, sendingMethods: ['manual'] })).toBe(
      true,
    );
    expect(
      needEcpayFile({
        ...base,
        invoiceEdiFormat: false,
        ecpayEnabled: false,
        extraEdis: ['tw_ecpay_send'],
      }),
    ).toBe(true);
    expect(needEcpayFile({ ...base, invoiceEdiFormat: false })).toBe(false);
  });
});

describe('ecpayAttachment', () => {
  test('file names replace the move name separators', () => {
    expect(ecpayAttachmentName('INV/2025/0001', 'invoice')).toBe('INV_2025_0001_ecpay.json');
    expect(ecpayAttachmentName('INV/2025/0001', 'allowance')).toBe(
      'INV_2025_0001_ecpay_issue_allowance.json',
    );
  });

  test('no needed file means no attachment', () => {
    expect(
      ecpayAttachment({
        needFile: false,
        extraEdis: [],
        invoiceName: 'INV/1',
        resModel: 'account.move',
        resId: 1,
      }),
    ).toBeNull();
  });

  test('the send EDI stores the invoice JSON', () => {
    expect(
      ecpayAttachment({
        needFile: true,
        extraEdis: ['tw_ecpay_send'],
        invoiceName: 'INV/1',
        resModel: 'account.move',
        resId: 7,
        invoiceJson: { a: 1 },
      }),
    ).toEqual({
      name: 'INV_1_ecpay.json',
      raw: '{"a":1}',
      mimetype: 'application/json',
      resModel: 'account.move',
      resId: 7,
      resField: 'l10n_tw_edi_file',
    });
  });

  test('the allowance EDI stores the allowance JSON', () => {
    const attachment = ecpayAttachment({
      needFile: true,
      extraEdis: ['tw_ecpay_issue_allowance'],
      invoiceName: 'INV/1',
      resModel: 'account.move',
      resId: 8,
      allowanceJson: { b: 2 },
    });
    expect(attachment?.name).toBe('INV_1_ecpay_issue_allowance.json');
    expect(attachment?.raw).toBe('{"b":2}');
  });

  test('a needed file without an ECPay EDI keeps the empty Odoo attachment', () => {
    const attachment = ecpayAttachment({
      needFile: true,
      extraEdis: [],
      invoiceName: 'INV/1',
      resModel: 'account.move',
      resId: 9,
    });
    expect(attachment?.name).toBe('');
    expect(attachment?.raw).toBe('{}');
  });
});

describe('send flow decisions', () => {
  test('ecpayJsonSource prefers the fresh attachment, then the stored file', () => {
    expect(ecpayJsonSource({ hasAttachment: true, hasInvoiceFile: true })).toBe('attachment');
    expect(ecpayJsonSource({ hasAttachment: false, hasInvoiceFile: true })).toBe('invoice-file');
    expect(ecpayJsonSource({ hasAttachment: false, hasInvoiceFile: false })).toBe('regenerate');
  });

  test('error titles', () => {
    expect(ecpayWebServiceErrorTitle('tw_ecpay_send')).toBe(
      'Error when sending the invoices to ECPay.',
    );
    expect(ecpayWebServiceErrorTitle('tw_ecpay_issue_allowance')).toBe(
      'Error when sending the allowances to ECPay.',
    );
    expect(ECPAY_INFO_ERROR_TITLE).toBe('Error when getting the invoice data from ECPay.');
  });

  test('the invoice info is refreshed only for a sent invoice', () => {
    expect(shouldRefreshEcpayInfo({ extraEdis: ['tw_ecpay_send'], ediState: 'invoiced' })).toBe(
      true,
    );
    expect(shouldRefreshEcpayInfo({ extraEdis: ['tw_ecpay_send'], ediState: 'valid' })).toBe(false);
    expect(
      shouldRefreshEcpayInfo({ extraEdis: ['tw_ecpay_issue_allowance'], ediState: 'invoiced' }),
    ).toBe(false);
  });
});
