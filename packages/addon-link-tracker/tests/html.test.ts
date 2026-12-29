// Ports of Odoo 20 test_mail_render_mixin.py link discovery and label
// extraction (addons/link_tracker/tools/html.py).
import { describe, expect, test } from 'bun:test';

import {
  findLinksWithUrlsAndLabels,
  getLabelFromElements,
  MAX_LABEL_LENGTH,
  planShortenLinks,
} from '../index';
import type { HtmlComment, HtmlElement, HtmlNode } from '../index';

const element = (
  tag: string,
  attributes: Record<string, string> = {},
  children: HtmlNode[] = [],
  text: string | null = null,
): HtmlElement => ({ tag, attributes, children, text });
const anchor = (href: string, children: HtmlNode[] = [], text: string | null = null) =>
  element('a', { href }, children, text);
const root = (...children: HtmlNode[]) => element('div', {}, children);
const comment = (value: string): HtmlComment => ({ comment: value });
const img = (attributes: Record<string, string>) => element('img', attributes);

describe('find_links_with_urls_and_labels (tools/html.py:11-45)', () => {
  const base = 'https://test.odoo.com';

  test('the anchor text is the label', () => {
    const [link] = findLinksWithUrlsAndLabels(
      root(anchor('https://gitlab.com', [], 'test_label')),
      base,
    );
    expect(link!.url).toBe('https://gitlab.com');
    expect(link!.label).toBe('test_label');
  });

  test('relative hrefs are made absolute', () => {
    const links = findLinksWithUrlsAndLabels(
      root(anchor('/odoo'), anchor('?a=1'), anchor('#')),
      base,
    );
    expect(links.map((link) => link.url)).toEqual([`${base}/odoo`, `${base}?a=1`, `${base}#`]);
  });

  test('without text the first media label is used', () => {
    const links = findLinksWithUrlsAndLabels(
      root(
        anchor('https://a.com', [img({ src: 'imagesrc' })]),
        anchor('https://b.com', [img({})]),
        anchor('https://c.com', [img({ src: 'x/logo.png', alt: 'image' })]),
      ),
      base,
    );
    expect(links.map((link) => link.label)).toEqual(['[media] imagesrc', '', '[media] image']);
  });

  test('a link without href is skipped', () => {
    expect(findLinksWithUrlsAndLabels(root(element('a', {}, [], 'Without href')), base)).toEqual(
      [],
    );
  });

  test('skipRegex, skipPrefix and skipList use the URL boundary', () => {
    const links = findLinksWithUrlsAndLabels(
      root(
        anchor('mailto:a@b.com'),
        anchor('tel:123'),
        anchor('sms:123'),
        anchor(`${base}/r/abc`),
        anchor(`${base}/unsubscribe_from_list`),
        anchor(`${base}/unsubscribe_from_list_other`),
      ),
      base,
      {
        skipRegex: /^mailto:|tel:|sms:/,
        skipPrefix: `${base}/r/`,
        skipList: ['/unsubscribe_from_list'],
      },
    );
    expect(links.map((link) => link.url)).toEqual([`${base}/unsubscribe_from_list_other`]);
  });

  test('labels are truncated to MAX_LABEL_LENGTH', () => {
    const long = 'x'.repeat(MAX_LABEL_LENGTH + 5);
    const [link] = findLinksWithUrlsAndLabels(root(anchor('https://a.com', [], long)), base);
    expect(link!.label).toBe('x'.repeat(MAX_LABEL_LENGTH));
  });
});

describe('_get_label_from_elements (tools/html.py:48-64)', () => {
  test('the Outlook hack paragraph is searched recursively', () => {
    const hack = element('p', { class: 'o_outlook_hack' }, [img({ alt: "image2's trouble" })]);
    expect(getLabelFromElements([hack])).toBe("[media] image2's trouble");
  });

  test('comments are skipped and other tags are ignored', () => {
    expect(
      getLabelFromElements([comment('x'), element('em', {}, [], 'here'), img({ src: 'logo.png' })]),
    ).toBe('[media] logo.png');
  });

  test('a paragraph that is not the Outlook hack is ignored', () => {
    expect(getLabelFromElements([element('p', { class: 'other' }, [img({ alt: 'x' })])])).toBe('');
  });

  test('an image without alt or src yields no label', () => {
    expect(getLabelFromElements([img({})])).toBe('');
  });
});

describe('_shorten_links plan (mail_render_mixin.py:23-69)', () => {
  const base = 'https://test.odoo.com';

  test('each tracked node gets its resolved short URL', () => {
    const first = anchor('https://a.com', [], 'A');
    const second = anchor('https://b.com', [], 'B');
    const assignments = planShortenLinks(root(first, second), base, {
      shorten: ({ label }) => `${base}/r/${label}`,
    });
    expect(assignments.map(({ node, shortUrl }) => [node, shortUrl])).toEqual([
      [first, `${base}/r/A`],
      [second, `${base}/r/B`],
    ]);
  });

  test('_should_track_node filters links after the skip rules', () => {
    const assignments = planShortenLinks(
      root(
        anchor(`${base}/r/old`, [], 'old'),
        anchor('https://keep.com', [], 'keep'),
        anchor('https://drop.com', [], 'drop'),
      ),
      base,
      {
        skipPrefix: `${base}/r/`,
        shouldTrackNode: (node) => node.attributes?.href !== 'https://drop.com',
        shorten: ({ label }) => label,
      },
    );
    expect(assignments.map((assignment) => assignment.label)).toEqual(['keep']);
  });
});
