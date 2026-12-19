import { describe, expect, test } from 'bun:test';

import {
  VALIDATION_KARMA_GAIN,
  buildProfileValidationUrl,
  formatMidnight,
  generateProfileToken,
  planProfileValidationEmail,
  processProfileValidationToken,
  profileTokenPayload,
  profileValidationParams,
  quotePlus,
  resolveProfileUuid,
  urlEncode,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_profile/models/res_users.py:11,26-73.
// No Odoo unit test covers these helpers, so expected values are derived from
// the source; the digest was checked with sha256sum.
const now = new Date(2026, 11, 20, 15, 4, 5, 123);
const profileUuid = '11111111-1111-1111-1111-111111111111';
const tokenInput = { now, profileUuid, userId: 7, email: 'user@example.com' };
const expectedToken = '2e1aad7afe020072f82a3d3c6e8f25e9ba22ecbee2152269d8495664f4100d49';

describe('resolveProfileUuid (_generate_profile_token, res_users.py:31-34)', () => {
  test('keeps a stored uuid and stores nothing', () => {
    expect(resolveProfileUuid('stored-uuid', () => 'new-uuid')).toEqual({
      uuid: 'stored-uuid',
      valueToStore: null,
    });
  });

  test('generates and stores a uuid when missing or empty', () => {
    expect(resolveProfileUuid(null, () => 'new-uuid')).toEqual({
      uuid: 'new-uuid',
      valueToStore: 'new-uuid',
    });
    expect(resolveProfileUuid('', () => 'new-uuid')).toEqual({
      uuid: 'new-uuid',
      valueToStore: 'new-uuid',
    });
  });
});

describe('formatMidnight and profileTokenPayload (res_users.py:35-40)', () => {
  test('zeroes the time like datetime.replace', () => {
    expect(formatMidnight(now)).toBe('2026-12-20 00:00:00');
    expect(formatMidnight(new Date(2026, 0, 2, 23, 59, 59, 999))).toBe('2026-01-02 00:00:00');
  });

  test('joins midnight, uuid, user id and email with dashes', () => {
    expect(profileTokenPayload(tokenInput)).toBe(
      '2026-12-20 00:00:00-11111111-1111-1111-1111-111111111111-7-user@example.com',
    );
  });
});

describe('generateProfileToken (_generate_profile_token, res_users.py:26-40)', () => {
  test('is the lowercase hex sha256 of the utf-8 payload', () => {
    expect(generateProfileToken(tokenInput)).toBe(expectedToken);
  });

  test('changes with the day, uuid, user and email', () => {
    expect(generateProfileToken({ ...tokenInput, now: new Date(2026, 11, 21) })).not.toBe(
      expectedToken,
    );
    expect(generateProfileToken({ ...tokenInput, profileUuid: 'other' })).not.toBe(expectedToken);
    expect(generateProfileToken({ ...tokenInput, userId: 8 })).not.toBe(expectedToken);
    expect(generateProfileToken({ ...tokenInput, email: 'other@example.com' })).not.toBe(
      expectedToken,
    );
  });
});

describe('processProfileValidationToken (_process_profile_validation_token, res_users.py:68-73)', () => {
  test('a matching token on karma 0 grants the validation karma', () => {
    expect(
      processProfileValidationToken({ token: 'abc', validationToken: 'abc', karma: 0 }),
    ).toEqual({ accepted: true, karma: VALIDATION_KARMA_GAIN });
    expect(VALIDATION_KARMA_GAIN).toBe(3);
  });

  test('a wrong token or non-zero karma is rejected', () => {
    expect(
      processProfileValidationToken({ token: 'abc', validationToken: 'abd', karma: 0 }),
    ).toEqual({ accepted: false });
    expect(
      processProfileValidationToken({ token: 'abc', validationToken: 'abc', karma: 3 }),
    ).toEqual({ accepted: false });
  });
});

describe('quotePlus and urlEncode (odoo/_monkeypatches/werkzeug.py:465-490,884-912)', () => {
  test('quote_plus keeps _.-~ and encodes the rest', () => {
    expect(quotePlus('user@example.com')).toBe('user%40example.com');
    expect(quotePlus('a b+c/d:e')).toBe('a+b%2Bc%2Fd%3Ae');
    expect(quotePlus("!*'()")).toBe('%21%2A%27%28%29');
    expect(quotePlus('~._-')).toBe('~._-');
  });

  test('joins key=value pairs in order', () => {
    expect(
      urlEncode([
        ['token', 'abc'],
        ['user_id', '7'],
        ['email', 'user@example.com'],
      ]),
    ).toBe('token=abc&user_id=7&email=user%40example.com');
    expect(
      urlEncode(
        [
          ['a', '1'],
          ['b', '2'],
        ],
        ';',
      ),
    ).toBe('a=1;b=2');
  });
});

describe('profileValidationParams (_send_profile_validation_email, res_users.py:48-54)', () => {
  test('token, user_id and email come first, then the extra kwargs', () => {
    expect(
      profileValidationParams({
        token: 'abc',
        userId: 7,
        email: 'user@example.com',
        extra: { redirect_url: '/my', empty: '', skipped: null, absent: undefined },
      }),
    ).toEqual([
      ['token', 'abc'],
      ['user_id', '7'],
      ['email', 'user@example.com'],
      ['redirect_url', '/my'],
      ['empty', ''],
    ]);
  });

  test('builds the token url on the base url', () => {
    expect(
      buildProfileValidationUrl({
        baseUrl: 'http://localhost:8069',
        params: [
          ['token', 'abc'],
          ['user_id', '7'],
          ['email', 'user@example.com'],
        ],
      }),
    ).toBe(
      'http://localhost:8069/profile/validate_email?token=abc&user_id=7&email=user%40example.com',
    );
  });
});

describe('planProfileValidationEmail (_send_profile_validation_email, res_users.py:42-66)', () => {
  const basePlan = {
    ...tokenInput,
    baseUrl: 'http://localhost:8069',
    hasTemplate: true,
  };

  test('no email means no send', () => {
    expect(planProfileValidationEmail({ ...basePlan, email: null })).toEqual({
      send: false,
      tokenUrl: null,
    });
    expect(planProfileValidationEmail({ ...basePlan, email: '' })).toEqual({
      send: false,
      tokenUrl: null,
    });
  });

  test('without a mail template Odoo still returns True but builds no url', () => {
    expect(
      planProfileValidationEmail({ ...basePlan, email: 'user@example.com', hasTemplate: false }),
    ).toEqual({
      send: true,
      tokenUrl: null,
    });
  });

  test('with a template the token url is built', () => {
    expect(
      planProfileValidationEmail({
        ...basePlan,
        email: 'user@example.com',
        extraParams: { redirect_url: '/my' },
      }),
    ).toEqual({
      send: true,
      tokenUrl:
        `http://localhost:8069/profile/validate_email?token=${expectedToken}` +
        '&user_id=7&email=user%40example.com&redirect_url=%2Fmy',
    });
  });
});
