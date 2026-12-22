import { describe, expect, test } from 'bun:test';

import {
  isDebitSequenceUsed,
  myinvoisPortalHost,
  myinvoisQrValue,
  submissionBatches,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/myinvois_document.py
// (Odoo 20 @ 67611077d3ee).

describe('misc helpers', () => {
  test('submissions are batched by 100', () => {
    expect(submissionBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(submissionBatches([1, 2], 100)).toEqual([[1, 2]]);
  });

  test('the QR portal host depends on the EDI mode', () => {
    expect(myinvoisPortalHost('prod')).toBe('myinvois.hasil.gov.my');
    expect(myinvoisPortalHost('test')).toBe('preprod.myinvois.hasil.gov.my');
  });

  test('the QR value needs a long id', () => {
    expect(
      myinvoisQrValue({ ediMode: 'prod', externalUuid: 'uuid', documentLongId: '123-789-654' }),
    ).toBe('https://myinvois.hasil.gov.my/uuid/share/123-789-654');
    expect(
      myinvoisQrValue({ ediMode: 'prod', externalUuid: 'uuid', documentLongId: null }),
    ).toBeNull();
  });

  test('the debit sequence needs the feature and the journal setting', () => {
    expect(isDebitSequenceUsed({ debitNotesUsed: true, journalDebitSequence: true })).toBe(true);
    expect(isDebitSequenceUsed({ debitNotesUsed: false, journalDebitSequence: true })).toBe(false);
  });
});
