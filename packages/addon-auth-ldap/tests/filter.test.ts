import { describe, expect, test } from 'bun:test';

import { countFilterPlaceholders, escapeLdapFilterValue, formatLdapFilter } from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py:124-131 and
// python-ldap ldap.filter.escape_filter_chars/filter_format (RFC 4515).

describe('escapeLdapFilterValue (RFC 4515)', () => {
  test('ordinary values are unchanged', () => {
    expect(escapeLdapFilterValue('admin')).toBe('admin');
    expect(escapeLdapFilterValue('john.doe@example.com')).toBe('john.doe@example.com');
  });

  test('the five special characters are escaped with lowercase hex', () => {
    expect(escapeLdapFilterValue('*( )\\')).toBe('\\2a\\28 \\29\\5c');
    expect(escapeLdapFilterValue('\x00')).toBe('\\00');
  });

  test('non-ASCII characters are preserved, not escaped', () => {
    expect(escapeLdapFilterValue('josé')).toBe('josé');
  });
});

describe('countFilterPlaceholders (_get_entry, res_company_ldap.py:126)', () => {
  test('counts non-overlapping %s occurrences', () => {
    expect(countFilterPlaceholders('uid=%s')).toBe(1);
    expect(countFilterPlaceholders('(|(mail=%s)(uid=%s))')).toBe(2);
    expect(countFilterPlaceholders('cn=foo')).toBe(0);
    expect(countFilterPlaceholders('%%s')).toBe(1);
  });
});

describe('formatLdapFilter (_get_entry, res_company_ldap.py:130)', () => {
  test('substitutes the escaped login', () => {
    expect(formatLdapFilter('uid=%s', 'test_ldap_user')).toBe('uid=test_ldap_user');
  });

  test('every placeholder gets the same login', () => {
    expect(formatLdapFilter('(|(mail=%s)(uid=%s))', 'demo')).toBe('(|(mail=demo)(uid=demo))');
  });

  test('the login is escaped before substitution', () => {
    expect(formatLdapFilter('uid=%s', 'a*(b)')).toBe('uid=a\\2a\\28b\\29');
  });

  test('a template without placeholder is returned unchanged', () => {
    expect(formatLdapFilter('cn=foo', 'demo')).toBe('cn=foo');
  });

  test('%% is a literal percent', () => {
    expect(formatLdapFilter('(uid=%s)', 'x')).toBe('(uid=x)');
    expect(formatLdapFilter('100%%=%s', 'x')).toBe('100%=x');
  });

  test('unused arguments raise like Python formatting', () => {
    expect(() => formatLdapFilter('%%s', 'x')).toThrow(
      'not all arguments converted during string formatting',
    );
  });

  test('unsupported conversions raise', () => {
    expect(() => formatLdapFilter('uid=%d', 'x')).toThrow("unsupported format character 'd'");
  });

  test('a trailing percent is an incomplete format', () => {
    expect(() => formatLdapFilter('uid=%', 'x')).toThrow('incomplete format');
  });
});
