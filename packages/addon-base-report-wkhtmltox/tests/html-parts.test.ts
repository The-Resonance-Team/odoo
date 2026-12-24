import { describe, expect, test } from 'bun:test';

import { extractWkhtmlLayoutParts } from '../index';
import { parseXml } from './fixtures/xml';

// Odoo 20 source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   _prepare_wkhtmltopdf_html :157-238
// QWeb rendering and serialization stay with the caller; these tests assert
// the extracted tree parts, body metadata and paperformat arguments.

describe('extractWkhtmlLayoutParts', () => {
  test('headers, footers, bodies and paperformat arguments are extracted', () => {
    const parts = extractWkhtmlLayoutParts(
      parseXml(`<root data-report-dpi="96" data-report-margin-top="5" data-other="x">
        <main>
          <div class="header">H1</div>
          <div class="footer">F1</div>
          <div class="article" data-oe-lang="fr" data-oe-model="sale.order" data-oe-id="12">A1</div>
          <div class="article">A2</div>
          <div class="not-header">NH</div>
        </main>
      </root>`),
      'sale.order',
    );
    expect(parts.header.tag).toBe('div');
    expect(parts.header.attributes).toEqual({ id: 'minimal_layout_report_headers' });
    expect(parts.header.children.map((child) => child.text)).toEqual(['H1']);
    expect(parts.footer.attributes).toEqual({ id: 'minimal_layout_report_footers' });
    expect(parts.footer.children.map((child) => child.text)).toEqual(['F1']);
    expect(parts.bodies.map(({ lang, resId }) => ({ lang, resId }))).toEqual([
      { lang: 'fr', resId: 12 },
      { lang: null, resId: null },
    ]);
    expect(parts.fallbackBodyChildren).toBeNull();
    expect(parts.specificPaperformatArgs).toEqual({
      'data-report-dpi': '96',
      'data-report-margin-top': '5',
    });
  });

  test('the header and footer are removed from their original parent', () => {
    const tree = parseXml(
      '<root><main><div class="header">H</div><p>text</p><div class="footer">F</div></main></root>',
    );
    const parts = extractWkhtmlLayoutParts(tree);
    expect(parts.bodies).toEqual([]);
    expect(parts.fallbackBodyChildren?.map((child) => child.tag)).toEqual(['p']);
  });

  test('a header outside main moves the fallback body parent', () => {
    const parts = extractWkhtmlLayoutParts(
      parseXml('<root><div class="header">H</div><main><p>text</p></main></root>'),
    );
    expect(parts.fallbackBodyChildren?.map((child) => child.tag)).toEqual(['main']);
  });

  test('the class token is normalized and matched exactly', () => {
    const parts = extractWkhtmlLayoutParts(
      parseXml(`<root><main>
        <div class="foo header bar">A</div>
        <div class="  header  ">B</div>
        <div class="headerless">C</div>
        <div class="HEADER">D</div>
        <span class="header">E</span>
      </main></root>`),
    );
    expect(parts.header.children.map((child) => child.text)).toEqual(['A', 'B']);
  });

  test('a div with both classes is a header only', () => {
    const parts = extractWkhtmlLayoutParts(
      parseXml('<root><main><div class="header footer">HF</div></main></root>'),
    );
    expect(parts.header.children).toHaveLength(1);
    expect(parts.footer.children).toHaveLength(0);
  });

  test('nested articles are all bodies in document order', () => {
    const parts = extractWkhtmlLayoutParts(
      parseXml(
        '<root><main><div class="article">outer<div class="article">inner</div></div></main></root>',
      ),
    );
    expect(parts.bodies.map(({ node }) => node.text)).toEqual(['outer', 'inner']);
  });

  test('the record id needs the matching model', () => {
    const parts = extractWkhtmlLayoutParts(
      parseXml(`<root><main>
        <div class="article" data-oe-model="sale.order" data-oe-id="7">A</div>
        <div class="article" data-oe-model="sale.order">B</div>
        <div class="article" data-oe-model="account.move" data-oe-id="9">C</div>
      </main></root>`),
      'sale.order',
    );
    expect(parts.bodies.map(({ resId }) => resId)).toEqual([7, 0, null]);
  });

  test('a null report model never matches a missing model attribute', () => {
    const parts = extractWkhtmlLayoutParts(
      parseXml('<root><main><div class="article" data-oe-id="3">A</div></main></root>'),
    );
    expect(parts.bodies[0].resId).toBeNull();
  });

  test('no data-report attributes means no paperformat arguments', () => {
    const parts = extractWkhtmlLayoutParts(parseXml('<root><main><p>x</p></main></root>'));
    expect(parts.specificPaperformatArgs).toEqual({});
  });

  test('a layout without main is an error', () => {
    expect(() => extractWkhtmlLayoutParts(parseXml('<root><p>x</p></root>'))).toThrow(
      'The report layout has no <main> element',
    );
  });
});
