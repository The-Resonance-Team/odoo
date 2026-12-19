import { describe, expect, test } from 'bun:test';

import { buildTotpKeyUri } from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/wizard/auth_totp_wizard.py:33-55
// The query format is Google Authenticator's key URI format.

describe('buildTotpKeyUri (wizard:39-51)', () => {
  test('the standard URI of a secret', () => {
    expect(
      buildTotpKeyUri({
        issuer: 'Odoo',
        login: 'admin',
        secret: 'GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ',
      }),
    ).toBe(
      'otpauth://totp/Odoo:admin?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Odoo&algorithm=SHA1&digits=6&period=30',
    );
  });

  test('the secret is compressed but not upper-cased', () => {
    expect(buildTotpKeyUri({ issuer: 'Odoo', login: 'admin', secret: 'gezd gnbv' })).toContain(
      'secret=gezdgnbv&',
    );
  });

  test('the label keeps colons and percent-encodes the login', () => {
    expect(buildTotpKeyUri({ issuer: 'Odoo', login: 'user@example.com', secret: 'A' })).toStartWith(
      'otpauth://totp/Odoo:user%40example.com?',
    );
    expect(buildTotpKeyUri({ issuer: 'Odoo', login: 'a:b', secret: 'A' })).toStartWith(
      'otpauth://totp/Odoo:a:b?',
    );
  });

  test('spaces are %20 in the label and + in the query', () => {
    const uri = buildTotpKeyUri({ issuer: 'My Company', login: 'admin', secret: 'A' });
    expect(uri).toStartWith('otpauth://totp/My%20Company:admin?');
    expect(uri).toContain('issuer=My+Company');
  });

  test('urllib quoting encodes characters encodeURIComponent leaves alone', () => {
    const uri = buildTotpKeyUri({ issuer: 'A+B', login: "o'brien!", secret: 'A' });
    expect(uri).toStartWith('otpauth://totp/A%2BB:o%27brien%21?');
    expect(uri).toContain('issuer=A%2BB');
  });

  test('UTF-8 is percent-encoded per byte', () => {
    expect(buildTotpKeyUri({ issuer: 'Société', login: 'é', secret: 'A' })).toStartWith(
      'otpauth://totp/Soci%C3%A9t%C3%A9:%C3%A9?',
    );
  });
});
