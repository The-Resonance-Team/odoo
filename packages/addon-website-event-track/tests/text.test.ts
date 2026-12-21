import { describe, expect, test } from 'bun:test';
import { escapeHtml, htmlToInnerContent, isHtmlEmpty, shorten, unescapeHtml } from '../index';

describe('text helpers', () => {
  test('isHtmlEmpty treats void formatting as empty', () => {
    expect(isHtmlEmpty(null)).toBe(true);
    expect(isHtmlEmpty('')).toBe(true);
    expect(isHtmlEmpty('<p><br/></p>')).toBe(true);
    expect(isHtmlEmpty('<p style="color: red"><br></p>')).toBe(true);
    expect(isHtmlEmpty('<p>Hello</p>')).toBe(false);
    expect(isHtmlEmpty('<i class="fa fa-star"/>')).toBe(false);
  });

  test('htmlToInnerContent strips tags and collapses whitespace', () => {
    expect(htmlToInnerContent('<div>Hello</div><p>World</p>')).toBe('Hello World');
    // Odoo replaces a literal nbsp before unescaping, so an entity stays nbsp.
    expect(htmlToInnerContent('<p>a&nbsp;&amp;&nbsp;b</p>')).toBe('a\u00a0&\u00a0b');
    expect(htmlToInnerContent('<p><br/></p>')).toBe('');
    expect(htmlToInnerContent('  <span>x</span>\n<span>y</span>  ')).toBe('x y');
  });

  test('unescapeHtml handles numeric and common named entities', () => {
    expect(unescapeHtml('&amp;&lt;&#65;&#x42;')).toBe('&<AB');
  });

  test('escapeHtml matches markupsafe substitutions', () => {
    expect(escapeHtml(`<a href='x'>&"`)).toBe('&lt;a href=&#39;x&#39;&gt;&amp;&#34;');
  });

  test('shorten keeps whole words and appends the placeholder', () => {
    expect(shorten('hello world', 20)).toBe('hello world');
    expect(shorten('hello world foo', 12)).toBe('hello [...]');
    expect(shorten('hello world foo bar', 17)).toBe('hello world [...]');
    expect(shorten('   hello   world  ', 20)).toBe('hello world');
    expect(shorten('hello world', 8)).toBe('[...]');
    expect(() => shorten('hello', 2)).toThrow('placeholder too large for max width');
  });
});
