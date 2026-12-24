import { describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';

import {
  checkMailingEmailToken,
  computeReportUnsubscribeUrl,
  computeTrackingUrl,
  computeUnsubscribeOneclickUrl,
  computeUnsubscribeUrl,
  computeViewUrl,
  constantTimeEquals,
  fetchUserInformation,
  generateMailRecipientToken,
  generateMailingRecipientToken,
  generateMailingReportToken,
  generateScopedToken,
  urlEncode,
  urlJoin,
} from '../index';

const hmacHex = (algorithm: 'sha256' | 'sha512', secret: string, payload: string): string =>
  createHmac(algorithm, secret).update(payload, 'utf8').digest('hex');

describe('scoped tokens (odoo/tools/misc.py hmac:1797-1827)', () => {
  test('the payload is repr((scope, message))', () => {
    expect(generateScopedToken({ secret: 's', scope: 'my-scope', message: 42 })).toBe(
      hmacHex('sha256', 's', "('my-scope', 42)"),
    );
    expect(generateScopedToken({ secret: 's', scope: 'my-scope', message: 'text' })).toBe(
      hmacHex('sha256', 's', "('my-scope', 'text')"),
    );
  });

  test('an empty scope or secret raises', () => {
    expect(() => generateScopedToken({ secret: 's', scope: '', message: 1 })).toThrow();
    expect(() => generateScopedToken({ secret: '', scope: 's', message: 1 })).toThrow();
  });

  test('mail open token uses its scope (mail_mail.py:27-28)', () => {
    expect(generateMailRecipientToken({ secret: 's', mailId: 5 })).toBe(
      hmacHex('sha256', 's', "('mass_mailing-mail_mail-open', 5)"),
    );
  });

  test('report token uses its scope (mailing.py:1364-1368)', () => {
    expect(generateMailingReportToken({ secret: 's', userId: 7 })).toBe(
      hmacHex('sha256', 's', "('mailing-report-deactivated', 7)"),
    );
  });
});

describe('_generate_mailing_recipient_token (mailing.py:1552-1564)', () => {
  test('SHA-512 over repr((dbname, mailing_id, document_id, email))', () => {
    expect(
      generateMailingRecipientToken({
        secret: 's',
        dbname: 'db',
        mailingId: 1,
        documentId: '2',
        email: 'a@b.c',
      }),
    ).toBe(hmacHex('sha512', 's', "('db', 1, 2, 'a@b.c')"));
  });

  test('the email and document change the token', () => {
    const base = { secret: 's', dbname: 'db', mailingId: 1, documentId: 2 };
    expect(generateMailingRecipientToken({ ...base, email: 'a@b.c' })).not.toBe(
      generateMailingRecipientToken({ ...base, email: 'd@e.f' }),
    );
  });
});

describe('consteq', () => {
  test('equal strings only', () => {
    expect(constantTimeEquals('abc', 'abc')).toBe(true);
    expect(constantTimeEquals('abc', 'abd')).toBe(false);
    expect(constantTimeEquals('abc', 'ab')).toBe(false);
    expect(constantTimeEquals(null, '')).toBe(true);
  });
});

describe('url helpers', () => {
  test('quote_plus encoding', () => {
    expect(urlEncode({ document_id: 2, email: 'a@b.c', hash_token: 'x y~' })).toBe(
      'document_id=2&email=a%40b.c&hash_token=x+y~',
    );
  });

  test('urljoin keeps the base path for absolute paths and replaces the last segment', () => {
    expect(urlJoin('http://localhost:8069', 'mailing/1/view?x=1')).toBe(
      'http://localhost:8069/mailing/1/view?x=1',
    );
    expect(urlJoin('http://localhost:8069/web', 'mailing/1')).toBe(
      'http://localhost:8069/mailing/1',
    );
    expect(urlJoin('http://localhost:8069', 'https://other.example/x')).toBe(
      'https://other.example/x',
    );
  });
});

describe('recipient URLs (mailing.py:1074-1111)', () => {
  const input = {
    baseUrl: 'http://localhost:8069',
    mailingId: 1,
    email: 'a@b.c',
    resId: 2,
    hashToken: 'tok',
  };
  const params = 'document_id=2&email=a%40b.c&hash_token=tok';

  test('one-click unsubscribe', () => {
    expect(computeUnsubscribeOneclickUrl(input)).toBe(
      `http://localhost:8069/mailing/1/unsubscribe_oneclick?${params}`,
    );
  });

  test('confirm unsubscribe', () => {
    expect(computeUnsubscribeUrl(input)).toBe(
      `http://localhost:8069/mailing/1/confirm_unsubscribe?${params}`,
    );
  });

  test('view in browser', () => {
    expect(computeViewUrl(input)).toBe(`http://localhost:8069/mailing/1/view?${params}`);
  });

  test('tracking pixel URL (mail_mail.py:17-25)', () => {
    expect(computeTrackingUrl({ baseUrl: 'http://x', mailId: 4, token: 't' })).toBe(
      'http://x/mail/track/4/t/blank.gif',
    );
  });

  test('report unsubscribe URL', () => {
    expect(computeReportUnsubscribeUrl({ baseUrl: 'http://x', token: 't', userId: 3 })).toBe(
      'http://x/mailing/report/unsubscribe?token=t&user_id=3',
    );
  });
});

describe('_check_mailing_email_token (controllers/main.py:18-52)', () => {
  const base = {
    hashToken: 'token',
    isPublicUser: false,
    mailingId: 1,
    hasMailingGroup: true,
    email: 'a@b.c',
    documentId: 2,
    requiredMailingId: true,
    mailingExists: true,
    expectedToken: 'token',
  };

  test('a matching token is ok', () => {
    expect(checkMailingEmailToken(base)).toBe('ok');
  });

  test('public users always need a token', () => {
    expect(checkMailingEmailToken({ ...base, hashToken: null, isPublicUser: true })).toBe(
      'bad-request',
    );
    expect(
      checkMailingEmailToken({
        ...base,
        hashToken: null,
        mailingId: null,
        requiredMailingId: false,
      }),
    ).toBe('ok');
  });

  test('mailing id without group needs a token', () => {
    expect(checkMailingEmailToken({ ...base, hashToken: null, hasMailingGroup: false })).toBe(
      'bad-request',
    );
  });

  test('a token needs mailing, email and document', () => {
    expect(checkMailingEmailToken({ ...base, email: null })).toBe('bad-request');
    expect(checkMailingEmailToken({ ...base, documentId: null })).toBe('bad-request');
    expect(checkMailingEmailToken({ ...base, mailingId: null })).toBe('bad-request');
  });

  test('missing mailing and wrong token', () => {
    expect(checkMailingEmailToken({ ...base, mailingExists: false })).toBe('not-found');
    expect(checkMailingEmailToken({ ...base, expectedToken: 'other' })).toBe('unauthorized');
  });

  test('no mailing requires mailing id only when asked', () => {
    expect(
      checkMailingEmailToken({
        ...base,
        hashToken: null,
        mailingId: null,
        requiredMailingId: true,
      }),
    ).toBe('bad-request');
    expect(
      checkMailingEmailToken({
        ...base,
        hashToken: null,
        mailingId: null,
        requiredMailingId: false,
      }),
    ).toBe('ok');
  });
});

describe('_fetch_user_information (controllers/main.py:60-63)', () => {
  test('token paths keep the given values, logged users use their email', () => {
    expect(
      fetchUserInformation({
        email: 'given@x.com',
        hashToken: 't',
        isPublicUser: true,
        userEmailNormalized: 'me@x.com',
      }),
    ).toEqual({ email: 'given@x.com', hashToken: 't' });
    expect(
      fetchUserInformation({
        email: 'given@x.com',
        hashToken: null,
        isPublicUser: false,
        userEmailNormalized: 'me@x.com',
      }),
    ).toEqual({ email: 'me@x.com', hashToken: null });
  });
});
