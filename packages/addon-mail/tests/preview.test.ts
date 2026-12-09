import { describe, expect, test } from 'bun:test';

import { computePreview } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_message.py:326-334
// (_compute_preview). Expected values were produced by executing the pinned
// Odoo is_html_empty/html_to_inner_content bodies (odoo/tools/mail.py:532-547,
// 597-611) and textwrap.shorten(inner, 190) on python3.12.13.

interface PreviewCase {
  readonly name: string;
  readonly body: string;
  readonly preview: string;
}

const CASES: readonly PreviewCase[] = [
  { name: 'plain text', body: 'Hello world', preview: 'Hello world' },
  { name: 'inline html tags', body: '<p>Hello <b>world</b></p>', preview: 'Hello world' },
  { name: 'block tags become spaces', body: '<div>Hello<br>world</div>', preview: 'Hello world' },
  { name: 'empty body', body: '', preview: '' },
  { name: 'formatting-only body', body: '<p style="color:red"><br></p>', preview: '' },
  { name: 'non-breaking space', body: '<p>Hello&nbsp;world</p>', preview: 'Hello world' },
  {
    name: 'named and numeric entities',
    body: '<p>&amp; &lt;tag&gt; &#233;</p>',
    preview: '& <tag> \u00e9',
  },
  { name: 'newlines become spaces', body: 'line one\nline two', preview: 'line one line two' },
  {
    name: 'edited marker span',
    body: '<span class="o-mail-Message-edited"></span>',
    preview: '',
  },
  { name: 'icon-only span', body: '<span class="fa fa-star"></span>', preview: '' },
  {
    name: 'long plain words are truncated',
    body: 'word '.repeat(60),
    preview:
      'word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word [...]',
  },
  {
    name: 'hyphenated words keep whole chunks',
    body: 'goof-ball '.repeat(30),
    preview:
      'goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball goof-ball [...]',
  },
  { name: 'one very long word', body: 'a'.repeat(300), preview: '[...]' },
  {
    name: 'excessive whitespace and tabs',
    body: '  multiple   spaces   and\ttabs  ',
    preview: 'multiple spaces and tabs',
  },
  { name: 'unicode text', body: 'caf\u00e9 na\u00efve', preview: 'caf\u00e9 na\u00efve' },
  {
    name: 'long html content',
    body: '<p>' + 'long html content '.repeat(20) + '</p>',
    preview:
      'long html content long html content long html content long html content long html content long html content long html content long html content long html content long html content long [...]',
  },
];

describe('computePreview', () => {
  for (const previewCase of CASES) {
    test(previewCase.name, () => {
      expect(computePreview(previewCase.body)).toBe(previewCase.preview);
    });
  }

  test('null body is an empty preview', () => {
    expect(computePreview(null)).toBe('');
  });
});
