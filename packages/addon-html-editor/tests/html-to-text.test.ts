import { describe, expect, test } from 'bun:test';

import type { HtmlNodeLike } from '../index';
import { htmlToText } from '../index';

// Ported from odoo-old/addons/html_editor/tests/test_converter.py
// (TestHTMLToText, commit 67611077d3ee). lxml E.* builders become plain nodes.

const div = (...children: HtmlNodeLike[]): HtmlNodeLike => ({ tag: 'div', children });
const p = (...children: HtmlNodeLike[]): HtmlNodeLike => ({ tag: 'p', children });
const section = (...children: HtmlNodeLike[]): HtmlNodeLike => ({ tag: 'section', children });
const span = (...children: HtmlNodeLike[]): HtmlNodeLike => ({ tag: 'span', children });
const br = (tail?: string): HtmlNodeLike => ({ tag: 'br', tail });
const text = (value: string): HtmlNodeLike => ({ tag: '#text', text: value });
const withText = (node: HtmlNodeLike, value: string): HtmlNodeLike => ({ ...node, text: value });

describe('htmlToText', () => {
  test('raw string', () => {
    expect(htmlToText(withText(div(), 'foobar'))).toBe('foobar');
  });

  test('br', () => {
    expect(htmlToText(div(text('foo'), br('bar')))).toBe('foo\nbar');
    expect(htmlToText(div(text('foo'), br(), br(), text('bar'), br(), text('baz')))).toBe(
      'foo\n\nbar\nbaz',
    );
  });

  test('p', () => {
    expect(htmlToText(div(text('foo'), p(text('bar')), text('baz')))).toBe('foo\n\nbar\n\nbaz');
    expect(htmlToText(div(p(text('foo'))))).toBe('foo');
    expect(htmlToText(div(text('foo'), p(text('bar'))))).toBe('foo\n\nbar');
    expect(htmlToText(div(p(text('foo')), text('bar')))).toBe('foo\n\nbar');
    expect(htmlToText(div(p(text('foo')), p(text('bar')), p(text('baz'))))).toBe(
      'foo\n\nbar\n\nbaz',
    );
  });

  test('div', () => {
    expect(htmlToText(div(text('foo'), div(text('bar')), text('baz')))).toBe('foo\nbar\nbaz');
    expect(htmlToText(div(div(text('foo'))))).toBe('foo');
    expect(htmlToText(div(text('foo'), div(text('bar'))))).toBe('foo\nbar');
    expect(htmlToText(div(div(text('foo')), text('bar')))).toBe('foo\nbar');
    expect(htmlToText(div(text('foo'), div(text('bar')), div(text('baz'))))).toBe('foo\nbar\nbaz');
  });

  test('other block', () => {
    expect(htmlToText(div(text('foo'), section(text('bar')), text('baz')))).toBe('foo\nbar\nbaz');
  });

  test('inline', () => {
    expect(htmlToText(div(text('foo'), span(text('bar')), text('baz')))).toBe('foobarbaz');
  });

  test('whitespace', () => {
    expect(htmlToText(div(text('foo\nbar'), br(), text('baz')))).toBe('foo bar\nbaz');
    expect(htmlToText(div(div(span(text('foo')), text(' bar')), text('baz')))).toBe('foo bar\nbaz');
  });
});
