import { describe, expect, test } from 'bun:test';

import {
  ETA_TOKEN_DEFAULT_LIFETIME,
  etaDocumentType,
  etaOriginMove,
  etaSigningSetupError,
  etaIsSignable,
  etaTokenExpiry,
  isEtaApplicable,
  isEtaExport,
  parseTokenLifetime,
} from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:470-493,
// 907-937 (Odoo 20 @ 67611077d3ee).
describe('etaDocumentType (account_move.py:479-487)', () => {
  const base = { moveType: 'out_invoice', isExport: false };

  test('invoice, credit note and debit note', () => {
    expect(etaDocumentType(base)).toBe('i');
    expect(etaDocumentType({ ...base, isDebitNote: true })).toBe('d');
    expect(etaDocumentType({ ...base, moveType: 'out_refund' })).toBe('c');
    expect(etaDocumentType({ ...base, moveType: 'in_refund' })).toBe('d');
  });

  test('other move types have no ETA document type', () => {
    expect(etaDocumentType({ ...base, moveType: 'in_invoice' })).toBe('');
    expect(etaDocumentType({ ...base, moveType: 'entry' })).toBe('');
  });

  test('export documents are e-prefixed', () => {
    expect(etaDocumentType({ ...base, isExport: true })).toBe('ei');
    expect(etaDocumentType({ ...base, moveType: 'out_refund', isExport: true })).toBe('ec');
    expect(etaDocumentType({ ...base, isDebitNote: true, isExport: true })).toBe('ed');
    expect(etaDocumentType({ ...base, moveType: 'in_refund', isExport: true })).toBe('ed');
    expect(etaDocumentType({ ...base, moveType: 'in_invoice', isExport: true })).toBe('');
  });
});

describe('isEtaExport (account_move.py:489-490)', () => {
  test('only an Egyptian commercial partner is domestic', () => {
    expect(isEtaExport('EG')).toBe(false);
    expect(isEtaExport('US')).toBe(true);
    expect(isEtaExport(null)).toBe(true);
    expect(isEtaExport(undefined)).toBe(true);
  });
});

describe('etaOriginMove (account_move.py:492-493)', () => {
  test('the reversed entry wins over the debit origin', () => {
    expect(etaOriginMove('REV', 'DEBIT')).toBe('REV');
    expect(etaOriginMove(null, 'DEBIT')).toBe('DEBIT');
    expect(etaOriginMove(null, null)).toBeNull();
  });
});

describe('isEtaApplicable (account_move.py:470-477)', () => {
  const posted = {
    apiMode: 'production' as const,
    countryCode: 'EG',
    state: 'posted',
    submissionState: 'to_send',
  };

  test('requires the same mode, Egypt, posted and a sendable submission', () => {
    expect(isEtaApplicable(posted, 'production')).toBe(true);
    expect(isEtaApplicable(posted, 'preproduction')).toBe(false);
    expect(isEtaApplicable({ ...posted, countryCode: 'US' }, 'production')).toBe(false);
    expect(isEtaApplicable({ ...posted, state: 'draft' }, 'production')).toBe(false);
    expect(isEtaApplicable({ ...posted, submissionState: 'rejected' }, 'production')).toBe(true);
    expect(isEtaApplicable({ ...posted, submissionState: 'accepted' }, 'production')).toBe(false);
    expect(isEtaApplicable({ ...posted, submissionState: null }, 'production')).toBe(false);
  });
});

describe('access token lifetime (account_move.py:907-937)', () => {
  test('expires_in is an int with a 3600 fallback', () => {
    expect(parseTokenLifetime(3600)).toBe(3600);
    expect(parseTokenLifetime('3600')).toBe(3600);
    expect(parseTokenLifetime(100.9)).toBe(100);
    expect(parseTokenLifetime(true)).toBe(1);
    expect(parseTokenLifetime(undefined)).toBe(ETA_TOKEN_DEFAULT_LIFETIME);
    expect(parseTokenLifetime(null)).toBe(ETA_TOKEN_DEFAULT_LIFETIME);
    expect(parseTokenLifetime('abc')).toBe(ETA_TOKEN_DEFAULT_LIFETIME);
  });

  test('the expiry keeps a 300 second margin and never goes backwards', () => {
    expect(etaTokenExpiry(1000, 3600)).toBe(4300);
    expect(etaTokenExpiry(1000, 100)).toBe(1000);
    expect(etaTokenExpiry(1000, 0)).toBe(1000);
  });
});

describe('signing filters and guards (account_move.py:172-200)', () => {
  test('only EG posted invoices ETA has not accepted or tested are signed', () => {
    const base = { countryCode: 'EG', state: 'posted', submissionState: 'to_send' };
    expect(etaIsSignable(base)).toBe(true);
    expect(etaIsSignable({ ...base, submissionState: 'rejected' })).toBe(true);
    expect(etaIsSignable({ ...base, submissionState: 'test' })).toBe(false);
    expect(etaIsSignable({ ...base, submissionState: 'accepted' })).toBe(false);
    expect(etaIsSignable({ ...base, countryCode: 'US' })).toBe(false);
    expect(etaIsSignable({ ...base, state: 'draft' })).toBe(false);
  });

  test('one company at a time, then a drive and certificate outside demo', () => {
    const base = {
      companyCount: 1,
      companyName: 'My Company',
      apiMode: 'production',
      hasDrive: true,
      hasCertificate: true,
    };
    expect(etaSigningSetupError({ ...base, companyCount: 2 })).toBe(
      'Please only sign invoices from one company at a time.',
    );
    expect(
      etaSigningSetupError({ ...base, apiMode: 'demo', hasDrive: false, hasCertificate: false }),
    ).toBeNull();
    expect(etaSigningSetupError({ ...base, hasDrive: false })).toBe(
      'Please setup a personal drive for company My Company',
    );
    expect(etaSigningSetupError({ ...base, hasCertificate: false })).toBe(
      'Please setup the certificate on the thumb drive menu',
    );
    expect(etaSigningSetupError(base)).toBeNull();
  });
});
