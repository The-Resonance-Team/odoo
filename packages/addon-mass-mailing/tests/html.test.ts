import { describe, expect, test } from 'bun:test';

import { isHtmlEmpty, matchInlineImage, MSO_COMMENT_RE, unescapeHtmlEntities } from '../index';

describe('is_html_empty (odoo/tools/mail.py:532-546)', () => {
  test('empty and void contents', () => {
    expect(isHtmlEmpty(false)).toBe(true);
    expect(isHtmlEmpty('')).toBe(true);
    expect(isHtmlEmpty('<p style="margin: 0"><br></p>')).toBe(true);
    expect(isHtmlEmpty('<div><span></span></div>')).toBe(true);
    expect(isHtmlEmpty('&nbsp;')).toBe(true);
  });

  test('real text is not empty', () => {
    expect(isHtmlEmpty('<p>Hello</p>')).toBe(false);
    expect(isHtmlEmpty('<section>a</section>')).toBe(false);
  });

  test('font icons count as content', () => {
    expect(isHtmlEmpty('<span class="fa fa-star"></span>')).toBe(false);
    expect(isHtmlEmpty('<i class="oi oi-check"></i>')).toBe(false);
  });
});

describe('inline image helpers (mailing.py:31-35)', () => {
  test('match data URLs like image_re.match', () => {
    expect(matchInlineImage('data:image/png;base64,AAAA')).toEqual({
      mimetype: 'image/png',
      base64: 'AAAA',
    });
    expect(matchInlineImage('https://example.com/a.png')).toBeNull();
  });

  test('MSO conditional comments are matched', () => {
    expect(MSO_COMMENT_RE.test('<!--[if mso]><v:image/><![endif]-->')).toBe(true);
    expect(MSO_COMMENT_RE.test('<p>plain</p>')).toBe(false);
  });
});

describe('unescapeHtmlEntities', () => {
  test('named and numeric references', () => {
    expect(unescapeHtmlEntities('&amp;&lt;&gt;&quot;&#39;')).toBe('&<>"\'');
    expect(unescapeHtmlEntities('a&nbsp;b')).toBe('a\u00a0b');
    expect(unescapeHtmlEntities('&#x41;')).toBe('A');
    expect(unescapeHtmlEntities('&unknown;')).toBe('&unknown;');
  });
});
