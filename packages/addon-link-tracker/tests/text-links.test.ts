// Ports of Odoo 20 test_mail_render_mixin.py text shortening and the
// odoo/tools/mail.py helpers it uses (TEXT_URL_REGEX, text_url_replace).
import { describe, expect, test } from 'bun:test';

import {
  findTextUrls,
  htmlUnescape,
  planShortenLinksText,
  shouldShortenTextUrl,
  textUrlReplace,
} from '../index';

describe('TEXT_URL_REGEX (odoo/tools/mail.py:515-519)', () => {
  test('matches queries and commas, and stops before end dots', () => {
    const content = `
One with question mark: https://boinc.berkeley.edu/forum_thread.php?id=14544&postid=106833&options=2,3. Ok.
One with commas and dots without query: https://boinc.berkeley.edu/options/2,3/view, Should work too.
One with many end dots: https://boinc.berkeley.edu/other_options/2,3/view...
`;
    expect(findTextUrls(content)).toEqual([
      'https://boinc.berkeley.edu/forum_thread.php?id=14544&postid=106833&options=2,3',
      'https://boinc.berkeley.edu/options/2,3/view',
      'https://boinc.berkeley.edu/other_options/2,3/view..',
    ]);
  });

  test('duplicates are returned once, in first-seen order', () => {
    expect(findTextUrls('https://a.com https://a.com https://b.com')).toEqual([
      'https://a.com',
      'https://b.com',
    ]);
  });
});

describe('_shorten_links_text filters (mail_render_mixin.py:88-94)', () => {
  const base = 'https://test.odoo.com';

  test('shortened and unsubscribe URLs are skipped', () => {
    expect(shouldShortenTextUrl(`${base}/r/abc`, { baseUrl: base })).toBe(false);
    expect(shouldShortenTextUrl(`${base}/sms/unsub`, { baseUrl: base })).toBe(false);
    expect(shouldShortenTextUrl('https://example.com/page', { baseUrl: base })).toBe(true);
  });

  test('blacklist items match a path segment, not a prefix of one', () => {
    const options = { baseUrl: base, blacklist: ['/blacklist', '/view'] };
    expect(shouldShortenTextUrl('https://example.com/page/blacklist', options)).toBe(false);
    expect(shouldShortenTextUrl('https://example.com/page/blacklist/', options)).toBe(false);
    expect(shouldShortenTextUrl('https://example.com/page/view?param=true', options)).toBe(false);
    expect(shouldShortenTextUrl('https://example.com/page/viewform', options)).toBe(true);
    expect(shouldShortenTextUrl('https://example.com/page/blacklistpage', options)).toBe(true);
  });
});

describe('text_url_replace (odoo/tools/mail.py:1036-1038)', () => {
  test('replaces a URL but not a subpart of a longer one', () => {
    expect(textUrlReplace('https://a.com/x', 'SHORT', 'https://a.com/x https://a.com/xy')).toBe(
      'SHORT https://a.com/xy',
    );
  });

  test('replaces every complete occurrence', () => {
    expect(textUrlReplace('https://a.com', 'S', 'https://a.com and https://a.com')).toBe('S and S');
  });
});

describe('html.unescape (mail_render_mixin.py:96)', () => {
  test('numeric and common named references decode', () => {
    expect(htmlUnescape('a&amp;b&#33;&#x21;&lt;')).toBe('a&b!!<');
    expect(htmlUnescape('&unknown;')).toBe('&unknown;');
  });
});

describe('_shorten_links_text (mail_render_mixin.py:76-102)', () => {
  const base = 'https://test.odoo.com';

  test('skips filtered URLs, unescapes, dedupes and replaces', () => {
    const calls: Record<string, unknown>[] = [];
    const shortByUrl = new Map<string, string>();
    const content = `old ${base}/r/abc and ${base}/sms/unsub and https://example.com/page/blacklist and https://example.com/ok?a=1&amp;b=2 twice https://example.com/ok?a=1&amp;b=2`;
    const result = planShortenLinksText(content, {
      baseUrl: base,
      blacklist: ['/blacklist'],
      linkTrackerVals: { campaign_id: 3 },
      shorten: (vals) => {
        calls.push(vals);
        const url = String(vals.url);
        if (!shortByUrl.has(url)) shortByUrl.set(url, `${base}/r/code${shortByUrl.size + 1}`);
        return shortByUrl.get(url)!;
      },
    });
    expect(calls).toEqual([{ campaign_id: 3, url: 'https://example.com/ok?a=1&b=2' }]);
    expect(result).toBe(
      `old ${base}/r/abc and ${base}/sms/unsub and https://example.com/page/blacklist and ${base}/r/code1 twice ${base}/r/code1`,
    );
  });

  test('a URL without a short URL is left untouched', () => {
    const content = 'see https://example.com/x';
    expect(planShortenLinksText(content, { baseUrl: base, shorten: () => null })).toBe(content);
  });
});
