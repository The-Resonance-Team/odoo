import { describe, expect, test } from 'bun:test';

import { htmlEscape, imagesFromHtml, textFromHtml } from '../index';

describe('html helpers', () => {
  test('htmlEscape escapes the five markupsafe characters', () => {
    expect(htmlEscape(`a & b < c > d "e" 'f'`)).toBe(
      'a &amp; b &lt; c &gt; d &#34;e&#34; &#39;f&#39;',
    );
  });

  test('textFromHtml drops script, style and svg content', () => {
    expect(textFromHtml('<h2>Test Content</h2>', true)).toBe('Test Content');
    expect(
      textFromHtml(
        '<p>Hello</p><script>alert(1)</script><style>.a{}</style><svg><text>x</text></svg><p>World</p>',
        true,
      ),
    ).toBe('Hello World');
  });

  test('textFromHtml drops the hidden editor element', () => {
    expect(
      textFromHtml(
        '<p>Keep</p><div class="css_non_editable_mode_hidden">Drop</div><p>Too</p>',
        true,
      ),
    ).toBe('Keep Too');
  });

  test('textFromHtml keeps whitespace unless collapsing', () => {
    expect(textFromHtml('<p>a</p>\n<p>b</p>')).toBe('a \n b');
    expect(textFromHtml('<p>a</p>\n<p>b</p>', true)).toBe('a b');
  });

  test('imagesFromHtml resolves relative sources and drops data uris', () => {
    expect(
      imagesFromHtml(
        '<img src="/one.png"><img src="two.png"><img src="data:image/png;base64,xx"><img src="https://cdn.example/three.png"><img src="/one.png">',
        'https://example.com',
      ),
    ).toEqual([
      'https://example.com/one.png',
      'https://example.com/two.png',
      'https://cdn.example/three.png',
    ]);
  });

  test('imagesFromHtml returns nothing for an empty fragment', () => {
    expect(imagesFromHtml('', 'https://example.com')).toEqual([]);
    expect(imagesFromHtml('   ', 'https://example.com')).toEqual([]);
  });
});
