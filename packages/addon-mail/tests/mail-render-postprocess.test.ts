import { describe, expect, test } from 'bun:test';

import { postprocessTemplateRender, replaceLocalLinks } from '@odoo/addon-mail';

// Odoo 20 source: odoo-old/addons/mail/models/mail_render_mixin.py.
// _replace_local_links: :152-192, _render_template_postprocess: :659-676,
// odoo-old/odoo/tools/urls.py urljoin: :20-81.

const BASE = 'http://localhost:8069';

describe('replaceLocalLinks (mail_render_mixin.py:152-192)', () => {
  // TestMailRender.test_replace_local_links, with base_url = get_base_url().
  const cases: [string, string][] = [
    ['<a href="/web/path?a=a&b=b"/>', `<a href="${BASE}/web/path?a=a&b=b"/>`],
    ['<img src="/web/path?a=a&b=b"/>', `<img src="${BASE}/web/path?a=a&b=b"/>`],
    ['<v:fill src="/web/path?a=a&b=b"/>', `<v:fill src="${BASE}/web/path?a=a&b=b"/>`],
    ['<v:image src="/web/path?a=a&b=b"/>', `<v:image src="${BASE}/web/path?a=a&b=b"/>`],
    [
      '<div style="background-image:url(/web/path?a=a&b=b);"/>',
      `<div style="background-image:url(${BASE}/web/path?a=a&b=b);"/>`,
    ],
    [
      '<div style="background-image:url(\'/web/path?a=a&b=b\');"/>',
      `<div style="background-image:url('${BASE}/web/path?a=a&b=b');"/>`,
    ],
    [
      '<div style="background-image:url(&#34;/web/path?a=a&b=b&#34;);"/>',
      `<div style="background-image:url(&#34;${BASE}/web/path?a=a&b=b&#34;);"/>`,
    ],
    ['<div background="/web/path?a=a&b=b"/>', `<div background="${BASE}/web/path?a=a&b=b"/>`],
    [
      '<div style=\'background-image:url("/web/path?a=a&b=b");\'/>',
      `<div style='background-image:url("${BASE}/web/path?a=a&b=b");'/>`,
    ],
  ];

  for (const [source, expected] of cases) {
    test(`${source} -> absolute`, () => {
      expect(replaceLocalLinks(source, BASE)).toBe(expected);
    });
  }

  test('empty HTML is returned unchanged', () => {
    expect(replaceLocalLinks('', BASE)).toBe('');
  });

  test('only single-slash local links are replaced', () => {
    for (const untouched of [
      '<a href="https://example.com/x"/>',
      '<a href="mailto:a@b.example"/>',
      '<a href="//cdn.example.com/x"/>',
      '<a href="web/path"/>',
      '<img src="data:image/png;base64,AAAA"/>',
    ]) {
      expect(replaceLocalLinks(untouched, BASE)).toBe(untouched);
    }
  });

  test('several links are all replaced', () => {
    expect(replaceLocalLinks('<a href="/aa"><img src="/bb"/></a>', BASE)).toBe(
      `<a href="${BASE}/aa"><img src="${BASE}/bb"/></a>`,
    );
  });

  test('urljoin appends after the base path and normalizes duplicate slashes', () => {
    expect(replaceLocalLinks('<a href="/web/x"/>', 'http://host/odoo')).toBe(
      '<a href="http://host/odoo/web/x"/>',
    );
    expect(replaceLocalLinks('<a href="/web/x"/>', 'http://host/odoo/')).toBe(
      '<a href="http://host/odoo/web/x"/>',
    );
  });

  test('percent escapes decode as strict UTF-8', () => {
    expect(replaceLocalLinks('<a href="/web/caf%C3%A9"/>', BASE)).toContain('/web/caf%C3%A9');
    expect(() => replaceLocalLinks('<a href="/web/%ff"/>', BASE)).toThrow();
  });

  test('dot segments are refused after percent-decoding', () => {
    expect(() => replaceLocalLinks('<a href="/web/../x"/>', BASE)).toThrow('Dot segments');
    expect(() => replaceLocalLinks('<a href="/web/%2e%2e/x"/>', BASE)).toThrow('Dot segments');
  });
});

describe('postprocessTemplateRender (mail_render_mixin.py:659-676)', () => {
  const rendered = new Map<bigint | null, string>([
    [1n, '<a href="/one"/>'],
    [2n, '<img src="/two"/>'],
  ]);

  test('each record uses its own base URL', () => {
    const baseByResId = new Map<bigint | null, string>([
      [1n, 'http://record-1.example'],
      [2n, 'http://record-2.example'],
    ]);
    expect(
      postprocessTemplateRender('res.partner', rendered, (resId) => baseByResId.get(resId), BASE),
    ).toEqual(
      new Map<bigint | null, string>([
        [1n, '<a href="http://record-1.example/one"/>'],
        [2n, '<img src="http://record-2.example/two"/>'],
      ]),
    );
  });

  test('without a model the web base URL is used', () => {
    expect(postprocessTemplateRender(null, rendered, () => 'http://ignored.example', BASE)).toEqual(
      new Map<bigint | null, string>([
        [1n, `<a href="${BASE}/one"/>`],
        [2n, `<img src="${BASE}/two"/>`],
      ]),
    );
  });

  test('a missing record base URL falls back to the web base URL', () => {
    expect(
      postprocessTemplateRender(
        'res.partner',
        new Map([[0n, '<a href="/xx"/>']]),
        () => null,
        BASE,
      ),
    ).toEqual(new Map([[0n, `<a href="${BASE}/xx"/>`]]));
  });

  test('the input map is not mutated', () => {
    postprocessTemplateRender('res.partner', rendered, () => 'http://record.example', BASE);
    expect(rendered.get(1n)).toBe('<a href="/one"/>');
  });

  test('an empty rendered value stays empty', () => {
    expect(postprocessTemplateRender('res.partner', new Map([[1n, '']]), () => BASE, BASE)).toEqual(
      new Map([[1n, '']]),
    );
  });
});
