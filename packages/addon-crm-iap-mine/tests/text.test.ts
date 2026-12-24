import { describe, expect, test } from 'bun:test';

import { isHtmlEmpty, pythonTitle, textwrapShorten, unescapeHtml } from '../index';

describe('pythonTitle (str.title)', () => {
  test('title-cases words and lowercases the rest', () => {
    expect(pythonTitle('customer service')).toBe('Customer Service');
    expect(pythonTitle('customer_service')).toBe('Customer_Service');
    expect(pythonTitle('CEO')).toBe('Ceo');
    expect(pythonTitle('head of sales')).toBe('Head Of Sales');
  });

  test('an uncased character starts a new word', () => {
    expect(pythonTitle("don't")).toBe("Don'T");
    expect(pythonTitle('abc123def')).toBe('Abc123Def');
    expect(pythonTitle('')).toBe('');
  });
});

describe('textwrapShorten (textwrap.shorten)', () => {
  test('collapses whitespace and keeps text that fits', () => {
    expect(textwrapShorten('  Hello   world! ', 12)).toBe('Hello world!');
    expect(textwrapShorten('short', 40, '...')).toBe('short');
  });

  test('keeps whole words before the placeholder', () => {
    expect(textwrapShorten('Hello  world!', 11)).toBe('Hello [...]');
    expect(textwrapShorten('aaaa bbbb cccc', 10, '...')).toBe('aaaa...');
  });

  test('an over-long word leaves only the placeholder, like break_long_words', () => {
    expect(textwrapShorten('abcdefghij klm', 8, '...')).toBe('...');
  });

  test('a placeholder wider than the width raises like Python', () => {
    expect(() => textwrapShorten('abcdef', 2, '...')).toThrow();
  });
});

describe('isHtmlEmpty (mail.py:532-547)', () => {
  test('missing content and void formatting tags are empty', () => {
    expect(isHtmlEmpty(null)).toBe(true);
    expect(isHtmlEmpty(undefined)).toBe(true);
    expect(isHtmlEmpty('')).toBe(true);
    expect(isHtmlEmpty('<p style="font-weight:bold"><br></p>')).toBe(true);
    expect(isHtmlEmpty('<div><span>&nbsp;</span></div>')).toBe(true);
  });

  test('text or an icon tag is content', () => {
    expect(isHtmlEmpty('<p>Hello</p>')).toBe(false);
    expect(isHtmlEmpty('<span class="fa fa-star"></span>')).toBe(false);
    expect(isHtmlEmpty('<p>&amp;</p>')).toBe(false);
  });
});

describe('unescapeHtml (html.unescape)', () => {
  test('named, decimal and hexadecimal entities', () => {
    expect(unescapeHtml('&amp;&lt;&gt;&quot;&#39;')).toBe('&<>"\'');
    expect(unescapeHtml('&#65;&#x42;')).toBe('AB');
    expect(unescapeHtml('&unknown;')).toBe('&unknown;');
  });
});
