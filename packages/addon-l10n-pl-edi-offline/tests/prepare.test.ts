import { describe, expect, test } from 'bun:test';

import {
  PREPARATION_CERTIFICATE_ERROR,
  PREPARATION_FROZEN_XML_ERROR,
  PREPARATION_KEY_USAGE_ERROR,
  PREPARATION_UNSUPPORTED_ERROR,
  correctedInvoiceWaiting,
  ksefUnavailableMessage,
  offlineCorrectedInvoiceError,
  offlinePreparationError,
  offlinePreparationValues,
  offlineXmlAttachment,
  shouldIssueOffline,
  type OfflinePreparationInput,
} from '@odoo/addon-l10n-pl-edi-offline';

// account_move.py:196-301.

describe('offline fallback decision (account_move.py:231-241)', () => {
  test('only customer invoices and credit notes with a certificate go offline', () => {
    expect(shouldIssueOffline({ moveType: 'out_invoice', hasOfflineCertificate: true })).toBe(true);
    expect(shouldIssueOffline({ moveType: 'out_refund', hasOfflineCertificate: true })).toBe(true);
    expect(shouldIssueOffline({ moveType: 'in_invoice', hasOfflineCertificate: true })).toBe(false);
    expect(shouldIssueOffline({ moveType: 'out_invoice', hasOfflineCertificate: false })).toBe(
      false,
    );
  });

  test('the fallback message names the error', () => {
    expect(ksefUnavailableMessage('KSeF API Error')).toBe(
      'KSeF was unavailable, so the invoice was issued in Offline24. It will be submitted to KSeF automatically. Error: KSeF API Error',
    );
  });
});

const VALID: OfflinePreparationInput = {
  countryCode: 'PL',
  register: true,
  state: 'posted',
  moveType: 'out_invoice',
  hasCertificate: true,
  hasPrivateKey: true,
  certificateValid: true,
  hasContentCommitment: true,
  hasFrozenXml: false,
};

describe('prepare validation (account_move.py:243-276)', () => {
  test('a posted Polish customer invoice with a valid certificate passes', () => {
    expect(offlinePreparationError(VALID)).toBeNull();
    expect(offlinePreparationError({ ...VALID, moveType: 'out_refund' })).toBeNull();
  });

  test('the invoice check comes first', () => {
    expect(offlinePreparationError({ ...VALID, countryCode: 'DE', hasCertificate: false })).toBe(
      PREPARATION_UNSUPPORTED_ERROR,
    );
    expect(offlinePreparationError({ ...VALID, register: false })).toBe(
      PREPARATION_UNSUPPORTED_ERROR,
    );
    expect(offlinePreparationError({ ...VALID, state: 'draft' })).toBe(
      PREPARATION_UNSUPPORTED_ERROR,
    );
    expect(offlinePreparationError({ ...VALID, moveType: 'in_invoice' })).toBe(
      PREPARATION_UNSUPPORTED_ERROR,
    );
  });

  test('the certificate needs its private key and validity', () => {
    expect(offlinePreparationError({ ...VALID, hasCertificate: false })).toBe(
      PREPARATION_CERTIFICATE_ERROR,
    );
    expect(offlinePreparationError({ ...VALID, hasPrivateKey: false })).toBe(
      PREPARATION_CERTIFICATE_ERROR,
    );
    expect(offlinePreparationError({ ...VALID, certificateValid: false })).toBe(
      PREPARATION_CERTIFICATE_ERROR,
    );
  });

  test('the certificate must allow content commitment', () => {
    expect(offlinePreparationError({ ...VALID, hasContentCommitment: false })).toBe(
      PREPARATION_KEY_USAGE_ERROR,
    );
  });

  test('a frozen XML blocks a second preparation', () => {
    expect(offlinePreparationError({ ...VALID, hasFrozenXml: true })).toBe(
      PREPARATION_FROZEN_XML_ERROR,
    );
  });
});

describe('preparation values (account_move.py:277-289)', () => {
  const preparedAt = new Date('2026-03-20T12:00:00Z');

  test('queues the invoice with its deadline and attempt dates', () => {
    expect(
      offlinePreparationValues({ preparedAt, invoiceDate: '2026-03-20', sessionId: 'SESSION' }),
    ).toEqual({
      l10n_pl_edi_status: 'offline_pending',
      l10n_pl_edi_session_id: 'SESSION',
      l10n_pl_edi_offline_deadline: '2026-03-23',
      l10n_pl_edi_offline_next_attempt: preparedAt,
      l10n_pl_edi_offline_prepared_at: preparedAt,
      l10n_pl_edi_offline_error: false,
    });
  });

  test('an empty session is stored as false', () => {
    expect(
      offlinePreparationValues({ preparedAt, invoiceDate: '2026-03-20', sessionId: null })
        .l10n_pl_edi_session_id,
    ).toBe(false);
    expect(
      offlinePreparationValues({ preparedAt, invoiceDate: '2026-03-20', sessionId: '' })
        .l10n_pl_edi_session_id,
    ).toBe(false);
  });
});

describe('frozen XML attachment (account_move.py:214-229)', () => {
  test('the name escapes the invoice slashes and keeps the FA3 prefix', () => {
    expect(offlineXmlAttachment('INV/2026/0001')).toEqual({
      description: 'KSeF Offline Invoice XML',
      name: 'FA3-INV_2026_0001.xml',
      mimetype: 'application/xml',
      resModel: 'account.move',
      resField: 'l10n_pl_edi_attachment_file',
    });
  });
});

describe('corrected invoice guard (account_move.py:196-212)', () => {
  test('only an unstatused move reversing an offline one waits', () => {
    expect(correctedInvoiceWaiting({ status: null, reversedEntryStatus: 'offline_pending' })).toBe(
      true,
    );
    expect(correctedInvoiceWaiting({ status: null, reversedEntryStatus: 'offline_failed' })).toBe(
      true,
    );
    expect(
      correctedInvoiceWaiting({ status: 'sent', reversedEntryStatus: 'offline_pending' }),
    ).toBe(false);
    expect(correctedInvoiceWaiting({ status: null, reversedEntryStatus: 'accepted' })).toBe(false);
    expect(correctedInvoiceWaiting({ status: null, reversedEntryStatus: null })).toBe(false);
  });

  test('one danger line per waiting invoice, joined with a newline', () => {
    expect(offlineCorrectedInvoiceError(['INV/1', 'INV/2'])).toEqual({
      l10n_pl_edi_offline_corrected_invoice_pending: {
        level: 'danger',
        message:
          'The corrected invoice INV/1 is waiting for its Offline24 submission to KSeF. Send its credit note once it is accepted.\n' +
          'The corrected invoice INV/2 is waiting for its Offline24 submission to KSeF. Send its credit note once it is accepted.',
      },
    });
  });

  test('no waiting invoice adds no error', () => {
    expect(offlineCorrectedInvoiceError([])).toBeNull();
  });

  test('the recordset collapses duplicate invoices', () => {
    const error = offlineCorrectedInvoiceError(['INV/1', 'INV/1']);
    expect(
      error?.l10n_pl_edi_offline_corrected_invoice_pending.message.match(/INV\/1/g),
    ).toHaveLength(1);
  });
});
