import { describe, expect, test } from 'bun:test';
import {
  type Many2manyCommand,
  FormValueError,
  binaryFilter,
  booleanFilter,
  floatValue,
  htmlEscape,
  htmlKeepUrl,
  intValue,
  many2manyFilter,
  one2manyFilter,
  plaintextToHtml,
  tagsFilter,
} from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/controllers/form.py:100-149 and
// odoo-old/odoo/tools/mail.py:548-558, 700-736.
describe('intValue', () => {
  test('parses Python int() strings', () => {
    expect(intValue('42')).toBe(42);
    expect(intValue(' 7 ')).toBe(7);
    expect(intValue('+3')).toBe(3);
    expect(intValue('-4')).toBe(-4);
    expect(intValue('4_2')).toBe(42);
  });

  test('rejects what Python int() rejects', () => {
    expect(() => intValue('3.5')).toThrow(FormValueError);
    expect(() => intValue('')).toThrow(FormValueError);
    expect(() => intValue('1_')).toThrow(FormValueError);
    expect(() => intValue('abc')).toThrow(FormValueError);
  });
});

describe('floatValue', () => {
  test('parses Python float() strings', () => {
    expect(floatValue('1.5')).toBe(1.5);
    expect(floatValue('1e3')).toBe(1000);
    expect(floatValue(' 2 ')).toBe(2);
    expect(floatValue('.5')).toBe(0.5);
    expect(floatValue('5.')).toBe(5);
    expect(floatValue('1_0.5')).toBe(10.5);
    expect(floatValue('inf')).toBe(Infinity);
    expect(floatValue('-Infinity')).toBe(-Infinity);
    expect(floatValue('nan')).toBeNaN();
  });

  test('rejects what Python float() rejects', () => {
    expect(() => floatValue('')).toThrow(FormValueError);
    expect(() => floatValue('.')).toThrow(FormValueError);
    expect(() => floatValue('abc')).toThrow(FormValueError);
    expect(() => floatValue('1e')).toThrow(FormValueError);
  });
});

describe('booleanFilter', () => {
  test('is Python bool() of the submitted string', () => {
    expect(booleanFilter('x', '')).toBe(false);
    expect(booleanFilter('x', '0')).toBe(true);
    expect(booleanFilter('x', 'false')).toBe(true);
    expect(booleanFilter('x', 'on')).toBe(true);
  });
});

describe('one2manyFilter and many2manyFilter', () => {
  test('splits ids and applies int()', () => {
    expect(one2manyFilter('x', '1,2,3')).toEqual([1, 2, 3]);
    expect(one2manyFilter('x', '1, 2')).toEqual([1, 2]);
    expect(() => one2manyFilter('x', '')).toThrow(FormValueError);
  });

  test('wraps ids in a (6, 0) command by default', () => {
    const defaultCommand: Many2manyCommand[] = [[6, 0, [1, 2]]];
    expect(many2manyFilter('x', '1,2')).toEqual(defaultCommand);
    const customCommand: Many2manyCommand[] = [[4, 9, [1, 2]]];
    expect(many2manyFilter('x', '1,2', [4, 9])).toEqual(customCommand);
  });
});

describe('tagsFilter', () => {
  test('splits on unescaped commas and unescapes', () => {
    expect(tagsFilter('x', 'a,b')).toEqual(['a', 'b']);
    expect(tagsFilter('x', 'a\\,b,c')).toEqual(['a,b', 'c']);
    expect(tagsFilter('x', 'a\\/b')).toEqual(['a\\b']);
  });
});

describe('htmlEscape', () => {
  test('uses markupsafe escapes', () => {
    expect(htmlEscape('<b> & "x" \'y\'')).toBe('&lt;b&gt; &amp; &#34;x&#34; &#39;y&#39;');
  });
});

describe('plaintextToHtml', () => {
  test('escapes, keeps line breaks and wraps in a paragraph', () => {
    expect(plaintextToHtml('hello\nworld')).toBe('<p>hello<br/>world</p>');
    expect(plaintextToHtml('<b>')).toBe('<p>&lt;b&gt;</p>');
  });

  test('turns two or more breaks into paragraph boundaries', () => {
    expect(plaintextToHtml('a\n\nb')).toBe('<p>a</p><p>b</p>');
    expect(plaintextToHtml('a\r\n\r\nb')).toBe('<p>a</p><p>b</p>');
  });

  test('linkifies URLs', () => {
    expect(plaintextToHtml('see http://example.com now')).toBe(
      '<p>see <a href="http://example.com" target="_blank" rel="noreferrer noopener">http://example.com</a> now</p>',
    );
  });
});

describe('htmlKeepUrl', () => {
  test('leaves text without URLs untouched', () => {
    expect(htmlKeepUrl('plain')).toBe('plain');
  });
});

describe('binaryFilter', () => {
  test('base64 encodes the uploaded bytes', () => {
    expect(binaryFilter('x', { filename: 'a.bin', bytes: new Uint8Array([1, 2, 3]) })).toBe('AQID');
  });
});
