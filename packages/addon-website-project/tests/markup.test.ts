import { describe, expect, test } from 'bun:test';

import { concatMarkup, escapeHtml, nl2br, nl2brEnclose, nl2brMarkup } from '../index';

// Odoo 20 source: odoo-old/odoo/addons/base/models/ir_qweb_fields.py:22-37
// and markupsafe escape semantics.

describe('escapeHtml', () => {
  test('escapes the five markupsafe characters, ampersand first', () => {
    expect(escapeHtml('&<>"\'')).toBe('&amp;&lt;&gt;&#34;&#39;');
  });

  test('does not double-escape', () => {
    expect(escapeHtml('&amp;')).toBe('&amp;amp;');
  });

  test('leaves plain text alone', () => {
    expect(escapeHtml('Fix this')).toBe('Fix this');
  });
});

describe('nl2br', () => {
  test('escapes then turns newlines into br', () => {
    expect(nl2br('a & b\nc')).toBe('a &amp; b<br>\nc');
  });

  test('no newline, no br', () => {
    expect(nl2br('<p>')).toBe('&lt;p&gt;');
  });
});

describe('nl2brEnclose', () => {
  test('wraps in div by default', () => {
    expect(nl2brEnclose('a\nb')).toBe('<div>a<br>\nb</div>');
    expect(nl2brEnclose('a\nb', 'div')).toBe('<div>a<br>\nb</div>');
  });

  test('wraps in the given tag', () => {
    expect(nl2brEnclose('Other Information', 'h4')).toBe('<h4>Other Information</h4>');
  });
});

describe('concatMarkup', () => {
  test('all plain parts stay plain and unescaped', () => {
    expect(concatMarkup([{ text: '<b>', trusted: false }])).toEqual({
      text: '<b>',
      markup: false,
    });
  });

  test('a plain part after a trusted one is escaped once', () => {
    expect(
      concatMarkup([
        { text: '<b>x</b>', trusted: true },
        { text: '<i>y</i>', trusted: false },
      ]),
    ).toEqual({ text: '<b>x</b>&lt;i&gt;y&lt;/i&gt;', markup: true });
  });

  test('a plain part before the first trusted one is not escaped', () => {
    expect(
      concatMarkup([
        { text: 'a&b', trusted: false },
        { text: '<b>', trusted: true },
      ]),
    ).toEqual({ text: 'a&b<b>', markup: true });
  });

  test('trusted parts are never escaped', () => {
    expect(concatMarkup([{ text: '<h4>x</h4>', trusted: true }])).toEqual({
      text: '<h4>x</h4>',
      markup: true,
    });
  });

  test('an empty concatenation is plain empty text', () => {
    expect(concatMarkup([])).toEqual({ text: '', markup: false });
  });
});

describe('nl2brMarkup', () => {
  test('markup is trusted: only newlines change', () => {
    expect(nl2brMarkup({ text: '<b>a</b>\nb', markup: true })).toBe('<b>a</b><br>\nb');
  });

  test('plain text is escaped first', () => {
    expect(nl2brMarkup({ text: '<b>a</b>\nb', markup: false })).toBe('&lt;b&gt;a&lt;/b&gt;<br>\nb');
  });
});
