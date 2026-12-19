import { describe, expect, test } from 'bun:test';

import { pythonQuote, pythonUnquote } from '../index';

// Expected values produced by Python 3's urllib.parse, the functions Odoo 20
// calls at cloud_storage_google/models/ir_attachment.py:5,41,46,49 and
// utils/cloud_storage_google_utils.py:12,259.

describe('pythonQuote', () => {
  test('keeps the always-safe characters and slashes by default', () => {
    expect(pythonQuote('hello world.txt')).toBe('hello%20world.txt');
    expect(pythonQuote('0/uuid/file name.txt')).toBe('0/uuid/file%20name.txt');
    expect(pythonQuote('a+b&c=d?e#f@g:h;i,j~k_l-m.n')).toBe(
      'a%2Bb%26c%3Dd%3Fe%23f%40g%3Ah%3Bi%2Cj~k_l-m.n',
    );
  });

  test('encodes non-ASCII text as UTF-8 escapes', () => {
    // The file name of Odoo's test_cloud_storage_google.py
    // test_generate_signed_url, which asserts the URL ends with quote(name).
    const fileName = ' ¥®°²Æçéðπ⁉€∇⓵▲☑♂♥✓➔『にㄅ㊀中한︸🌈🌍👌😀.txt';
    expect(pythonQuote(fileName)).toBe(
      '%20%C2%A5%C2%AE%C2%B0%C2%B2%C3%86%C3%A7%C3%A9%C3%B0%CF%80%E2%81%89%E2%82%AC%E2%88%87%E2%93%B5%E2%96%B2%E2%98%91%E2%99%82%E2%99%A5%E2%9C%93%E2%9E%94%E3%80%8E%E3%81%AB%E3%84%85%E3%8A%80%E4%B8%AD%ED%95%9C%EF%B8%B8%F0%9F%8C%88%F0%9F%8C%8D%F0%9F%91%8C%F0%9F%98%80.txt',
    );
  });

  test('a custom safe set keeps more characters', () => {
    expect(pythonQuote('a/b c', '')).toBe('a%2Fb%20c');
    expect(pythonQuote('a/b c', '/ ')).toBe('a/b c');
    expect(pythonQuote('a~b', '')).toBe('a~b');
  });
});

describe('pythonUnquote', () => {
  test('decodes UTF-8 percent escapes', () => {
    expect(pythonUnquote('0%2Ffile%20name.txt')).toBe('0/file name.txt');
    expect(pythonUnquote('a%2Bb%26c%3Dd')).toBe('a+b&c=d');
    expect(pythonUnquote('%E2%82%AC')).toBe('€');
  });

  test('leaves invalid escapes and replaces invalid UTF-8 like Python', () => {
    expect(pythonUnquote('%zz')).toBe('%zz');
    expect(pythonUnquote('%E2%82')).toBe('\uFFFD');
  });

  test('round-trips the quoted file name', () => {
    const fileName = '0/uuid/日本語 file.txt';
    expect(pythonUnquote(pythonQuote(fileName))).toBe(fileName);
  });
});
