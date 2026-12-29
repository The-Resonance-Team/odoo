import { describe, expect, test } from 'bun:test';

import {
  appendContentToHtml,
  applyTraceToShortenedLinks,
  computeOutgoingHeaders,
  filterMailServersForMailing,
  findHrefUrls,
  prepareOutgoingBody,
  replaceGenericLinks,
  shouldShortenLinksPostConvert,
  shouldTrackNode,
  traceShortenedUrl,
  trackingImageHtml,
} from '../index';

describe('URL_REGEX port (odoo/tools/mail.py:514)', () => {
  test('href attributes are found, mailto/tel/sms are skipped', () => {
    const body = `<a href="https://x/y">y</a><a href='mailto:a@b.c'>m</a><a href="tel:123">t</a><a href="sms:1">s</a>`;
    expect(findHrefUrls(body)).toEqual([{ href: 'href="https://x/y"', url: 'https://x/y' }]);
  });
});

describe('shortened link tracing (mail_mail.py:44-55)', () => {
  test('only /r/ paths on http get the trace suffix', () => {
    expect(traceShortenedUrl({ href: 'href="/r/abc"', url: '/r/abc' }, 7)).toBe(
      'href="/r/abc/m/7"',
    );
    expect(traceShortenedUrl({ href: 'href="https://x/web"', url: 'https://x/web' }, 7)).toBeNull();
  });

  test('all occurrences of a unique href are replaced once', () => {
    const body = '<a href="/r/a">1</a><a href="/r/a">2</a><a href="/r/b">3</a>';
    expect(applyTraceToShortenedLinks(body, 9)).toBe(
      '<a href="/r/a/m/9">1</a><a href="/r/a/m/9">2</a><a href="/r/b/m/9">3</a>',
    );
  });
});

describe('_prepare_outgoing_body (mail_mail.py:36-62)', () => {
  test('the tracking pixel is appended to the body', () => {
    expect(trackingImageHtml('http://x/t.gif')).toBe('<img src="http://x/t.gif"/>');
    const body = '<html><body><p onclick="X">Hi</p></body></html>';
    expect(appendContentToHtml(body, trackingImageHtml('http://x/t.gif'))).toBe(
      '<html><body><p onclick="X">Hi</p>\n<img src="http://x/t.gif"/>\n</body></html>',
    );
  });

  test('appends at the end without body or html tags', () => {
    expect(appendContentToHtml('<p>Hi</p>', '<img/>')).toBe('<p>Hi</p>\n<img/>\n');
  });

  test('a mailing with traces traces links and appends the pixel', () => {
    expect(
      prepareOutgoingBody({
        body: '<a href="/r/a">x</a>',
        hasMailing: true,
        hasTraces: true,
        traceId: 3,
        trackingUrl: 'http://x/t.gif',
      }),
    ).toBe('<a href="/r/a/m/3">x</a>\n<img src="http://x/t.gif"/>\n');
  });

  test('no mailing, no traces or no body leaves the body alone', () => {
    const body = '<a href="/r/a">x</a>';
    expect(
      prepareOutgoingBody({
        body,
        hasMailing: false,
        hasTraces: true,
        traceId: 3,
        trackingUrl: 'u',
      }),
    ).toBe(body);
    expect(
      prepareOutgoingBody({
        body,
        hasMailing: true,
        hasTraces: false,
        traceId: 3,
        trackingUrl: 'u',
      }),
    ).toBe(body);
    expect(
      prepareOutgoingBody({
        body: false,
        hasMailing: true,
        hasTraces: true,
        traceId: 3,
        trackingUrl: 'u',
      }),
    ).toBe('');
  });
});

describe('_prepare_outgoing_list (mail_mail.py:64-111)', () => {
  test('unsubscribe headers', () => {
    expect(computeOutgoingHeaders('http://x/u')).toEqual({
      'List-Unsubscribe': '<http://x/u>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      Precedence: 'list',
      'X-Auto-Response-Suppress': 'OOF',
    });
  });

  test('generic links become recipient links, except the unsubscribe one in tests', () => {
    const body = '<a href="http://x/unsubscribe_from_list">u</a><a href="http://x/view">v</a>';
    expect(
      replaceGenericLinks({
        body,
        baseUrl: 'http://x',
        unsubscribeUrl: 'http://x/u?t',
        viewUrl: 'http://x/v?t',
        isTestMailing: false,
      }),
    ).toBe('<a href="http://x/u?t">u</a><a href="http://x/v?t">v</a>');
    expect(
      replaceGenericLinks({
        body,
        baseUrl: 'http://x',
        unsubscribeUrl: 'http://x/u?t',
        viewUrl: 'http://x/v?t',
        isTestMailing: true,
      }),
    ).toBe('<a href="http://x/unsubscribe_from_list">u</a><a href="http://x/v?t">v</a>');
  });

  test('an empty body stays empty', () => {
    expect(
      replaceGenericLinks({
        body: false,
        baseUrl: 'http://x',
        unsubscribeUrl: 'u',
        viewUrl: 'v',
        isTestMailing: false,
      }),
    ).toBe(false);
  });

  test('a mailing never uses a personal mail server (mail_mail.py:30-34)', () => {
    const servers: { ownerUserId: number | false }[] = [{ ownerUserId: 1 }, { ownerUserId: false }];
    expect(filterMailServersForMailing(servers, true)).toEqual([{ ownerUserId: false }]);
    expect(filterMailServersForMailing(servers, false)).toEqual(servers);
  });
});

describe('mail.render.mixin overrides (mail_render_mixin.py:10-27)', () => {
  test('links are shortened only on request', () => {
    expect(shouldShortenLinksPostConvert({ post_convert_links: { a: 1 } })).toBe(true);
    expect(shouldShortenLinksPostConvert({})).toBe(false);
  });

  test('data-no-tracking nodes are not tracked', () => {
    expect(shouldTrackNode(true)).toBe(false);
    expect(shouldTrackNode(false)).toBe(true);
  });
});
