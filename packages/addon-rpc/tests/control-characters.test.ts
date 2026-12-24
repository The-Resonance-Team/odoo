import { describe, expect, test } from 'bun:test';

import { CONTROL_CHARACTER_CODES, stripControlCharacters } from '../index';

// Odoo 20 source: odoo-old/addons/rpc/controllers/xmlrpc.py CONTROL_CHARACTERS
// :31-32 and OdooMarshaller.dump_unicode :99-101.
// Odoo test: addons/rpc/tests/test_xmlrpc.py::test_xmlrpc_remove_control_characters.

describe('CONTROL_CHARACTER_CODES', () => {
  test('is 0 to 31 without tab, newline and carriage return', () => {
    const expected = Array.from({ length: 32 }, (_, code) => code).filter(
      (code) => !(code === 9 || code === 10 || code === 13),
    );
    expect([...CONTROL_CHARACTER_CODES]).toEqual(expected);
    expect(CONTROL_CHARACTER_CODES).toHaveLength(29);
  });
});

describe('stripControlCharacters', () => {
  test('removes a control character from a user name', () => {
    // test_xmlrpc_remove_control_characters: the stored name keeps \x03, the
    // XML-RPC read returns it without.
    expect(stripControlCharacters('bob with a control character: \x03')).toBe(
      'bob with a control character: ',
    );
  });

  test('keeps tab, newline and carriage return', () => {
    expect(stripControlCharacters('a\tb\nc\rd')).toBe('a\tb\nc\rd');
  });

  test('removes every disallowed code point', () => {
    for (const code of CONTROL_CHARACTER_CODES) {
      expect(stripControlCharacters(`a${String.fromCodePoint(code)}b`)).toBe('ab');
    }
  });

  test('keeps printable text, including non-latin characters', () => {
    expect(stripControlCharacters('héllo 世界')).toBe('héllo 世界');
  });
});
