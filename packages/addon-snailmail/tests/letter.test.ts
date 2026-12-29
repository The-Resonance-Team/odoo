import { describe, expect, test } from 'bun:test';

import {
  buildLetterAddressSnapshot,
  computeCoverAddress,
  computeCoverAddressSplit,
  computeLetterDisplayName,
  computeLetterReference,
  countPdfPages,
  DEFAULT_ENDPOINT,
  DEFAULT_LETTER_STATE,
  DEFAULT_TIMEOUT,
  ERROR_CODES,
  isLetterAddressComplete,
  LETTER_STATE_SELECTION,
  planLetterNotification,
  PRINT_ENDPOINT,
  SNAILMAIL_COMPANY_DEFAULTS,
  WEBHOOK_PATH,
  WEBHOOK_SIGNING_KEY_PARAM,
} from '@odoo/addon-snailmail';

// Source: odoo-old/addons/snailmail/models/snailmail_letter.py.
describe('snailmail.letter constants', () => {
  test('keeps the state selection in source order', () => {
    // :55-65.
    expect(LETTER_STATE_SELECTION).toEqual([
      ['pending', 'In Queue'],
      ['process', 'Processing'],
      ['sent', 'Sent'],
      ['error', 'Error'],
      ['canceled', 'Cancelled'],
    ]);
    expect(DEFAULT_LETTER_STATE).toBe('pending');
  });

  test('keeps the error codes in source order', () => {
    // :25-35.
    expect(ERROR_CODES).toEqual([
      'MISSING_REQUIRED_FIELDS',
      'CREDIT_ERROR',
      'TRIAL_ERROR',
      'NO_PRICE_AVAILABLE',
      'FORMAT_ERROR',
      'UNKNOWN_ERROR',
      'ATTACHMENT_ERROR',
      'LETTER_UNDELIVERABLE',
    ]);
  });

  test('keeps the IAP and webhook constants', () => {
    // :20-23, :205-206.
    expect(DEFAULT_ENDPOINT).toBe('https://iap-snailmail.odoo.com');
    expect(PRINT_ENDPOINT).toBe('/iap/snailmail/1/print');
    expect(DEFAULT_TIMEOUT).toBe(30);
    expect(WEBHOOK_PATH).toBe('/webhook/snailmail/1');
    expect(WEBHOOK_SIGNING_KEY_PARAM).toBe('snailmail.webhook_signing_key');
  });

  test('keeps the company defaults the letter fields copy', () => {
    // res_company.py:10-12.
    expect(SNAILMAIL_COMPANY_DEFAULTS).toEqual({ color: true, cover: false, duplex: false });
  });
});

describe('letter computes', () => {
  // :82-93.
  test('display name prefixes the attachment name when there is one', () => {
    expect(computeLetterDisplayName({ attachmentName: 'invoice.pdf', partnerName: 'Azure' })).toBe(
      'invoice.pdf - Azure',
    );
    expect(computeLetterDisplayName({ attachmentName: null, partnerName: 'Azure' })).toBe('Azure');
  });

  test('reference is "model,res_id"', () => {
    expect(computeLetterReference('res.partner', 42)).toBe('res.partner,42');
  });
});

describe('countPdfPages', () => {
  // :196-203.
  test('keeps the last /Count of the file', () => {
    expect(countPdfPages('%PDF-1.4 /Count 3 /Kids [] /Count 12 %%EOF')).toBe(12);
  });

  test('returns zero without a page count', () => {
    expect(countPdfPages('%PDF-1.4 no pages here')).toBe(0);
  });

  test('reads binary content', () => {
    expect(countPdfPages(new TextEncoder().encode('%PDF /Count 7'))).toBe(7);
  });
});

describe('letter creation values', () => {
  // :105-130.
  test('snapshots the partner address on the letter', () => {
    expect(
      buildLetterAddressSnapshot({
        street: 'Test Street 1',
        zip: '1234',
        city: 'Test City',
        countryId: 10,
      }),
    ).toEqual({
      street: 'Test Street 1',
      street2: null,
      zip: '1234',
      city: 'Test City',
      stateId: null,
      countryId: 10,
    });
  });

  test('plans a ready, read, snail notification', () => {
    expect(
      planLetterNotification({
        authorId: 4,
        mailMessageId: 10,
        resPartnerId: 7,
        letterId: 3,
      }),
    ).toEqual({
      authorId: 4,
      mailMessageId: 10,
      resPartnerId: 7,
      notificationType: 'snail',
      letterId: 3,
      isRead: true,
      notificationStatus: 'ready',
    });
  });
});

describe('isLetterAddressComplete', () => {
  // :493-497.
  const complete = { street: 'Main 1', city: 'Springfield', zip: '62701', countryId: 233 };

  test('accepts a complete address', () => {
    expect(isLetterAddressComplete(complete)).toBe(true);
  });

  test('rejects each missing required field', () => {
    for (const field of ['street', 'city', 'zip', 'countryId'] as const) {
      expect(isLetterAddressComplete({ ...complete, [field]: null })).toBe(false);
      expect(isLetterAddressComplete({ ...complete, [field]: '' })).toBe(false);
    }
  });

  test('rejects an empty address', () => {
    expect(isLetterAddressComplete({})).toBe(false);
  });
});

describe('cover address', () => {
  // :499-512, with the Odoo test test_cover_address_split_germany.
  const germany = {
    countryCode: 'DE',
    partnerDisplayName: 'Max Mustermann',
    zip: '10115',
    city: 'Musterstadt',
    countryName: 'Germany',
  };

  test('Germany joins both street lines and keeps zip/city on one line', () => {
    const cases = [
      ['Hauptstrasse 6', null, ['Hauptstrasse 6']],
      ['Hauptstrasse 6', 'OT Nebenort', ['Hauptstrasse 6 // OT Nebenort']],
      [null, 'OT Nebenort', ['OT Nebenort']],
      [null, null, []],
    ] as const;
    for (const [street, street2, streetLines] of cases) {
      expect(computeCoverAddressSplit({ ...germany, street, street2 })).toEqual([
        'Max Mustermann',
        ...streetLines,
        '10115 Musterstadt',
        'Germany',
      ]);
    }
  });

  test('another country splits the show_address display name', () => {
    const displayName = 'Mitchell Admin\n123 Main St\nSpringfield IL 62701\nUnited States';
    expect(
      computeCoverAddressSplit({ countryCode: 'US', partnerDisplayName: displayName }),
    ).toEqual(['Mitchell Admin', '123 Main St', 'Springfield IL 62701', 'United States']);
  });

  test('address html uses the partner name, else its parent, for the first line', () => {
    const values = { ...germany, street: 'Hauptstrasse 6' };
    expect(computeCoverAddress({ ...values, partnerName: 'Max Mustermann' })).toEqual({
      lines: ['Max Mustermann', 'Hauptstrasse 6', '10115 Musterstadt', 'Germany'],
      html: 'Max Mustermann<br/>Hauptstrasse 6<br/>10115 Musterstadt<br/>Germany',
    });
    expect(
      computeCoverAddress({ ...values, partnerName: null, partnerParentName: 'Parent AG' })
        .lines[0],
    ).toBe('Parent AG');
    expect(
      computeCoverAddress({ ...values, partnerName: null, partnerParentName: null }).lines[0],
    ).toBe('Max Mustermann');
  });
});
