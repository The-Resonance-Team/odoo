import { describe, expect, test } from 'bun:test';

import {
  entryStatusForBank,
  handleVerificationResponse,
  parseVerificationResponse,
  statusForErrorCode,
  stripPlPrefix,
  warsawWallTimeToUtc,
  type PlParsedVerificationEntry,
} from '@odoo/addon-l10n-pl';

// Responses transcribed from l10n_pl/tests/utils/fake_response.json.
const validResponse = JSON.stringify({
  result: {
    entries: [
      {
        identifier: '1111111111',
        subjects: [
          {
            name: 'IKEA RETAIL',
            nip: '1111111111',
            accountNumbers: ['61109010140000071219812874'],
          },
        ],
      },
    ],
    requestId: 'AZERTYUIOP-01',
    requestDateTime: '31-01-2026 10:00:00',
  },
});

const notFoundResponse = JSON.stringify({
  result: {
    entries: [
      {
        identifier: '0000000000',
        error: { code: 'WL-115', message: 'Incorrect tax identification number.' },
      },
    ],
    requestDateTime: '31-01-2026 10:00:00',
    requestId: 'AZERTYUIOP-15',
  },
});

const incorrectFormatResponse = JSON.stringify({
  result: {
    entries: [
      {
        identifier: 'TEST',
        error: { code: 'WL-113', message: 'The NIP field is incorrect. 10 characters required.' },
      },
    ],
    requestDateTime: '31-01-2026 10:00:00',
    requestId: 'AZERTYUIOP-13',
  },
});

const emptySubjectResponse = JSON.stringify({
  result: {
    entries: [{ identifier: '3333333333', subjects: [] }],
    requestId: 'AZERTYUIOP-04',
    requestDateTime: '31-01-2026 10:00:00',
  },
});

const parseEntries = (content: string): readonly PlParsedVerificationEntry[] => {
  const parsed = parseVerificationResponse(content);
  if (!parsed.ok) throw new Error(`expected a parsed response, got ${parsed.reason}`);
  return parsed.response.entries;
};

describe('Polish verification API response parsing (bank_account_verification.py:217-260)', () => {
  test('a correct NIP yields a subject entry with its account numbers', () => {
    const parsed = parseVerificationResponse(validResponse);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.response.requestId).toBe('AZERTYUIOP-01');
    expect(parsed.response.timestamp.toISOString()).toBe('2026-01-31T09:00:00.000Z');
    expect(parsed.response.entries).toEqual([
      {
        kind: 'subject',
        identifier: '1111111111',
        accountNumbers: ['61109010140000071219812874'],
      },
    ]);
  });

  test('error codes decide the status without a bank match', () => {
    expect(parseEntries(notFoundResponse)).toEqual([
      { kind: 'decided', identifier: '0000000000', status: 'not_found_partner' },
    ]);
    expect(parseEntries(incorrectFormatResponse)).toEqual([
      { kind: 'decided', identifier: 'TEST', status: 'not_found_partner' },
    ]);
    const unknown = JSON.parse(notFoundResponse);
    unknown.result.entries[0].error.code = 'WL-999';
    expect(parseEntries(JSON.stringify(unknown))).toEqual([
      { kind: 'decided', identifier: '0000000000', status: 'error' },
    ]);
  });

  test('WL-113 and WL-115 mean not found, anything else is an error', () => {
    expect(statusForErrorCode('WL-113')).toBe('not_found_partner');
    expect(statusForErrorCode('WL-115')).toBe('not_found_partner');
    expect(statusForErrorCode('WL-999')).toBe('error');
    expect(statusForErrorCode(null)).toBe('error');
  });

  test('an empty subject list is invalid', () => {
    expect(parseEntries(emptySubjectResponse)).toEqual([
      { kind: 'decided', identifier: '3333333333', status: 'invalid' },
    ]);
  });

  test('a subject entry matches each bank by its PL-stripped number', () => {
    const [entry] = parseEntries(validResponse);
    expect(entryStatusForBank(entry, 'PL61109010140000071219812874')).toBe('valid');
    expect(entryStatusForBank(entry, '61109010140000071219812874')).toBe('valid');
    expect(entryStatusForBank(entry, 'PL61109010140000071219812000')).toBe('invalid');
  });

  test('a decided entry ignores the bank', () => {
    const [entry] = parseEntries(notFoundResponse);
    expect(entryStatusForBank(entry, 'PL61109010140000071219812874')).toBe('not_found_partner');
  });

  test('the two-step PL prefix removal is case-sensitive and ordered', () => {
    expect(stripPlPrefix('PL61109010140000071219812874')).toBe('61109010140000071219812874');
    expect(stripPlPrefix('pl61109010140000071219812874')).toBe('61109010140000071219812874');
    expect(stripPlPrefix('PLPL123')).toBe('PL123');
    expect(stripPlPrefix('plPL123')).toBe('123');
    expect(stripPlPrefix('6110')).toBe('6110');
  });

  test('the Warsaw wall time converts to UTC in both DST seasons', () => {
    expect(warsawWallTimeToUtc('31-01-2026 10:00:00')?.toISOString()).toBe(
      '2026-01-31T09:00:00.000Z',
    );
    expect(warsawWallTimeToUtc('15-07-2026 10:00:00')?.toISOString()).toBe(
      '2026-07-15T08:00:00.000Z',
    );
    expect(warsawWallTimeToUtc('2026-01-31 10:00:00')).toBeNull();
  });

  test('malformed payloads report the reason instead of raising', () => {
    expect(parseVerificationResponse('not json')).toEqual({ ok: false, reason: 'invalid_json' });
    expect(parseVerificationResponse('{"nope":1}')).toEqual({ ok: false, reason: 'missing_key' });
    expect(
      parseVerificationResponse(
        '{"result":{"requestId":"x","requestDateTime":"2026-01-31 10:00:00"}}',
      ),
    ).toEqual({ ok: false, reason: 'invalid_date' });
  });
});

describe('API status handling (bank_account_verification.py:283-292)', () => {
  test('a 200 body is returned and any other status raises', () => {
    expect(handleVerificationResponse(200, '{"result":{}}')).toBe('{"result":{}}');
    expect(() => handleVerificationResponse(404, '')).toThrow('HTTP 404');
  });
});
