// Ports of Odoo's email normalization used by mail_group.
// Source: odoo-old/odoo/tools/mail.py:894-958. Expected values are the
// normalized forms Odoo's mail_group tests rely on.
import { describe, expect, test } from 'bun:test';

import { emailNormalize, emailSplit } from '../index';

describe('email_normalize (odoo/tools/mail.py:894-958)', () => {
  const cases: [string, string | false][] = [
    ['"Member 1" <member_1@test.com>', 'member_1@test.com'],
    ['"Bob" <bob@test.com>', 'bob@test.com'],
    ['"Boum" <sTd@teST.com>', 'std@test.com'],
    ['"Another Name" <bob.email@test.example.com>', 'bob.email@test.example.com'],
    ['bob@test.com', 'bob@test.com'],
    ['"Bob, Jr" <Bob@X.com>', 'bob@x.com'],
    ['Üser@Example.COM', 'Üser@example.com'],
    ['"Alice"', false],
    ['Foo', false],
    ['', false],
    ['tony@e.com, "Tony2" <tony2@e.com>', false],
  ];

  for (const [input, expected] of cases) {
    test(`${JSON.stringify(input)} -> ${expected}`, () => {
      expect(emailNormalize(input)).toBe(expected);
    });
  }

  test('false and null inputs', () => {
    expect(emailNormalize(false)).toBe(false);
    expect(emailNormalize(null)).toBe(false);
  });
});

describe('email_split (odoo/tools/mail.py:870-872)', () => {
  test('returns every address of a list', () => {
    expect(emailSplit('tony@e.com, "Tony2" <tony2@e.com>')).toEqual(['tony@e.com', 'tony2@e.com']);
  });

  test('drops parts without an address', () => {
    expect(emailSplit('Foo, "Alice"')).toEqual([]);
  });
});
