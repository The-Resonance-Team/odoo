import { describe, expect, test } from 'bun:test';
import {
  buildWebsiteFormSignaturePayload,
  consteq,
  getWebsiteFormSignatureFields,
  isWebsiteFormSignatureValid,
  signWebsiteFormPayload,
} from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/models/website_form.py:18-29 and
// odoo-old/odoo/tools/misc.py:1797-1825.
describe('getWebsiteFormSignatureFields', () => {
  test('signs the mail recipients of mail.mail only', () => {
    expect(getWebsiteFormSignatureFields('mail.mail')).toEqual([
      'email_to',
      'email_cc',
      'email_bcc',
    ]);
    expect(getWebsiteFormSignatureFields('res.partner')).toEqual([]);
  });
});

describe('buildWebsiteFormSignaturePayload', () => {
  test('returns null when no signed field has a truthy value', () => {
    expect(buildWebsiteFormSignaturePayload('res.partner', { name: 'x' })).toBeNull();
    expect(
      buildWebsiteFormSignaturePayload('mail.mail', { email_to: '', email_cc: undefined }),
    ).toBeNull();
  });

  test('sorts signed fields and keeps truthy string values', () => {
    expect(buildWebsiteFormSignaturePayload('mail.mail', { email_to: 'a@b.c' })).toBe(
      "('mail.mail', (('email_to', 'a@b.c'),))",
    );
    expect(
      buildWebsiteFormSignaturePayload('mail.mail', {
        email_to: 'a@b.c',
        email_cc: 'c@d.e',
        email_bcc: '',
      }),
    ).toBe("('mail.mail', (('email_cc', 'c@d.e'), ('email_to', 'a@b.c')))");
  });
});

describe('signWebsiteFormPayload', () => {
  // Vector computed independently with
  // openssl dgst -sha256 -hmac secret, over the exact UTF-8 message
  // ('website_form_signature', "('mail.mail', (('email_to', 'a@b.c'),))")
  test('HMAC-SHA256 of repr((scope, payload))', () => {
    const payload = buildWebsiteFormSignaturePayload('mail.mail', { email_to: 'a@b.c' });
    expect(payload).toBe("('mail.mail', (('email_to', 'a@b.c'),))");
    expect(signWebsiteFormPayload('secret', payload as string)).toBe(
      'b72d50584078d51fac9eeeb6dbf2ccd53c5e7d6e14329bf5fb4c3db02249e615',
    );
  });

  test('rejects an empty scope or secret', () => {
    expect(() => signWebsiteFormPayload('secret', 'payload', '')).toThrow(
      'Non-empty scope required',
    );
    expect(() => signWebsiteFormPayload('', 'payload')).toThrow('Non-empty secret required');
  });
});

describe('consteq and isWebsiteFormSignatureValid', () => {
  test('compares equal strings', () => {
    expect(consteq('abc', 'abc')).toBe(true);
    expect(consteq('abc', 'abd')).toBe(false);
    expect(consteq('abc', 'ab')).toBe(false);
  });

  test('accepts anything when nothing is signed', () => {
    expect(isWebsiteFormSignatureValid(undefined, null)).toBe(true);
    expect(isWebsiteFormSignatureValid('wrong', 'expected')).toBe(false);
    expect(isWebsiteFormSignatureValid('expected', 'expected')).toBe(true);
    expect(isWebsiteFormSignatureValid(undefined, 'expected')).toBe(false);
  });
});
