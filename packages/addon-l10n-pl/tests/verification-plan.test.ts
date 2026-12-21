import { describe, expect, test } from 'bun:test';

import {
  creationValues,
  PL_FAILED_VERIFICATION_STATUSES,
  PL_VERIFICATION_BATCH_SIZE,
  planVerificationWrites,
  storedPartnerBankAccountNumber,
  storedPartnerVat,
  vatIdentifierCandidates,
  verificationDate,
  verificationEndpoints,
  type PlExistingVerification,
  type PlVerificationValues,
} from '@odoo/addon-l10n-pl';

const timestamp = new Date('2026-01-31T09:00:00.000Z');
const now = new Date('2026-02-01T00:00:00.000Z');

const values = (overrides: Partial<PlVerificationValues>): PlVerificationValues => ({
  verificationStatus: 'valid',
  verificationTimestamp: timestamp,
  verificationRequestId: 'AZERTYUIOP-01',
  partnerBankId: null,
  partnerBankAccountNumber: null,
  partnerId: 'partner-1',
  partnerVat: null,
  ...overrides,
});

const existing = (overrides: Partial<PlExistingVerification>): PlExistingVerification => ({
  id: 'verification-1',
  verificationStatus: 'valid',
  partnerBankAccountNumber: null,
  partnerVat: null,
  ...overrides,
});

describe('verification endpoint planning (bank_account_verification.py:203-210)', () => {
  test('the API batch size is 30', () => {
    expect(PL_VERIFICATION_BATCH_SIZE).toBe(30);
  });

  test('no partners means no endpoint', () => {
    expect(verificationEndpoints([])).toEqual([]);
  });

  test('one endpoint per 30 partners, VAT prefix stripped', () => {
    const partners = [
      { id: 'p1', vat: 'PL1111111111' },
      { id: 'p2', vat: '2222222222' },
    ];
    expect(verificationEndpoints(partners)).toEqual([
      { endpoint: '/search/nips/1111111111,2222222222', partnerIds: ['p1', 'p2'] },
    ]);
    const many = Array.from({ length: 31 }, (_, index) => ({
      id: `p${index}`,
      vat: String(index).padStart(10, '0'),
    }));
    const endpoints = verificationEndpoints(many);
    expect(endpoints).toHaveLength(2);
    expect(endpoints[0]?.partnerIds).toHaveLength(30);
    expect(endpoints[1]?.partnerIds).toEqual(['p30']);
    expect(endpoints[1]?.endpoint).toBe('/search/nips/0000000030');
  });

  test('a repeated partner collapses like an Odoo recordset', () => {
    const endpoints = verificationEndpoints([
      { id: 'p1', vat: '1111111111' },
      { id: 'p1', vat: '1111111111' },
    ]);
    expect(endpoints).toEqual([{ endpoint: '/search/nips/1111111111', partnerIds: ['p1'] }]);
  });
});

describe('partner lookup candidates (bank_account_verification.py:328-330)', () => {
  test('the identifier is tried as given and with pl/PL prefixes', () => {
    expect(vatIdentifierCandidates('1111111111')).toEqual([
      '1111111111',
      'pl1111111111',
      'PL1111111111',
    ]);
  });
});

describe('creation values (bank_account_verification.py:294-326)', () => {
  const bank = {
    id: 'bank-1',
    sanitizedAccountNumber: 'PL61109010140000071219812874',
    partnerId: 'partner-1',
    partnerVat: '1111111111',
  };

  test('one row per bank account', () => {
    expect(
      creationValues(
        {
          status: 'valid',
          partnerBanks: [bank],
          timestamp,
          requestId: 'AZERTYUIOP-01',
        },
        now,
      ),
    ).toEqual([
      {
        verificationStatus: 'valid',
        verificationTimestamp: timestamp,
        verificationRequestId: 'AZERTYUIOP-01',
        partnerBankId: 'bank-1',
        partnerBankAccountNumber: 'PL61109010140000071219812874',
        partnerId: 'partner-1',
        partnerVat: '1111111111',
      },
    ]);
  });

  test('partners without bank account get a bank-less row', () => {
    expect(
      creationValues(
        { status: 'incomplete_partner', partners: [{ id: 'partner-2', vat: null }] },
        now,
      ),
    ).toEqual([
      {
        verificationStatus: 'incomplete_partner',
        verificationTimestamp: now,
        verificationRequestId: null,
        partnerBankId: null,
        partnerBankAccountNumber: null,
        partnerId: 'partner-2',
        partnerVat: null,
      },
    ]);
  });

  test('banks and partners are exclusive, as Odoo asserts', () => {
    expect(() =>
      creationValues(
        { status: 'error', partnerBanks: [bank], partners: [{ id: 'partner-2', vat: null }] },
        now,
      ),
    ).toThrow();
  });
});

describe('verification merge plan (bank_account_verification.py:243-260)', () => {
  test('pins the failed statuses, including the partner_not_found typo', () => {
    expect(PL_FAILED_VERIFICATION_STATUSES).toEqual([
      'incomplete_partner',
      'partner_not_found',
      'error',
    ]);
  });

  test('a failed verification is overwritten', () => {
    const candidate = values({
      verificationStatus: 'valid',
      partnerBankAccountNumber: 'bank-1',
      partnerVat: '1111111111',
    });
    const plan = planVerificationWrites(
      [
        existing({
          id: 'failed-1',
          verificationStatus: 'error',
          partnerBankAccountNumber: 'bank-1',
          partnerVat: '1111111111',
        }),
      ],
      [candidate],
    );
    expect(plan).toEqual({ updates: [{ id: 'failed-1', values: candidate }], creates: [] });
  });

  test('a not_found_partner verification is not retried because of the typo', () => {
    const candidate = values({
      partnerBankAccountNumber: 'bank-1',
      partnerVat: '1111111111',
    });
    const plan = planVerificationWrites(
      [
        existing({
          verificationStatus: 'not_found_partner',
          partnerBankAccountNumber: 'bank-1',
          partnerVat: '1111111111',
        }),
      ],
      [candidate],
    );
    expect(plan).toEqual({ updates: [], creates: [] });
  });

  test('every failed row of a key is updated', () => {
    const candidate = values({ partnerBankAccountNumber: 'bank-1', partnerVat: '111' });
    const plan = planVerificationWrites(
      [
        existing({
          id: 'a',
          verificationStatus: 'incomplete_partner',
          partnerBankAccountNumber: 'bank-1',
          partnerVat: '111',
        }),
        existing({
          id: 'b',
          verificationStatus: 'error',
          partnerBankAccountNumber: 'bank-1',
          partnerVat: '111',
        }),
      ],
      [candidate],
    );
    expect(plan.updates.map((update) => update.id)).toEqual(['a', 'b']);
    expect(plan.creates).toEqual([]);
  });

  test('an existing verification is kept and a new key is created', () => {
    const kept = values({ partnerBankAccountNumber: 'bank-1', partnerVat: '111' });
    const fresh = values({ partnerBankAccountNumber: 'bank-2', partnerVat: '222' });
    const plan = planVerificationWrites(
      [
        existing({
          verificationStatus: 'valid',
          partnerBankAccountNumber: 'bank-1',
          partnerVat: '111',
        }),
      ],
      [kept, fresh],
    );
    expect(plan.updates).toEqual([]);
    expect(plan.creates).toEqual([fresh]);
  });

  test('does not deduplicate creates, like Odoo', () => {
    const candidate = values({ partnerBankAccountNumber: 'bank-1', partnerVat: '111' });
    const plan = planVerificationWrites([], [candidate, candidate]);
    expect(plan.creates).toHaveLength(2);
  });
});

describe('stored computes (bank_account_verification.py:96-112)', () => {
  test('verification_date is the UTC date of the timestamp', () => {
    expect(verificationDate(new Date('2026-01-31T09:00:00.000Z'))).toBe('2026-01-31');
    expect(verificationDate(new Date('2026-01-31T23:30:00.000Z'))).toBe('2026-01-31');
  });

  test('the bank account number and VAT are written only once', () => {
    expect(storedPartnerBankAccountNumber(null, 'PL61')).toBe('PL61');
    expect(storedPartnerBankAccountNumber('PL61', 'PL62')).toBe('PL61');
    expect(storedPartnerVat(null, '1111111111')).toBe('1111111111');
    expect(storedPartnerVat('2222222222', '1111111111')).toBe('2222222222');
  });
});
