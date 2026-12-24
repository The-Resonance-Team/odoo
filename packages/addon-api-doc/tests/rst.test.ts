import { describe, expect, test } from 'bun:test';

import { firstChildText, parseDocstring, renderRstDocument, renderRstFragment } from '../index';

// Odoo 20 source: addons/api_doc/controllers/api_doc.py _DocUtils :608-678.
// The port keeps field-list extraction and the small HTML subset; docutils
// itself is a Gap (docs/diff/api_doc.md).

describe('parseDocstring', () => {
  test('splits fields from prose and keeps the bodies', () => {
    expect(parseDocstring('Intro.\n\n:param int a: an int.\n:param b: a B\n\nOutro.')).toEqual({
      prose: 'Intro.\n\nOutro.',
      fields: [
        { kind: 'param', name: 'int a', body: 'an int.' },
        { kind: 'param', name: 'b', body: 'a B' },
      ],
    });
  });

  test('a field body can span indented lines', () => {
    expect(parseDocstring(':param a: first line\n  second line\n  third').fields).toEqual([
      { kind: 'param', name: 'a', body: 'first line\nsecond line\nthird' },
    ]);
  });

  test('a field without a body is kept', () => {
    expect(parseDocstring(':param self:').fields).toEqual([
      { kind: 'param', name: 'self', body: '' },
    ]);
  });

  test('CRLF line endings are normalized', () => {
    expect(parseDocstring(':returns: ok\r\n')).toEqual({
      prose: '',
      fields: [{ kind: 'returns', name: '', body: 'ok' }],
    });
  });
});

describe('RST rendering', () => {
  test('an empty document keeps the document div', () => {
    expect(renderRstDocument('')).toBe('<div class="document"></div>');
  });

  test('paragraphs and bullet lists become HTML blocks', () => {
    expect(renderRstFragment('Text\n\n* beep\n* boop')).toBe(
      '<p>Text</p>\n<ul class="simple">\n<li>beep</li>\n<li>boop</li>\n</ul>',
    );
  });

  test('inline literals are escaped and rendered as docutils literals', () => {
    expect(renderRstFragment('``<x>``')).toBe('<p><tt class="docutils literal">&lt;x&gt;</tt></p>');
  });

  test('firstChildText strips inline markers from the first block', () => {
    expect(firstChildText('``list[int]`` of ids')).toBe('list[int] of ids');
    expect(firstChildText('')).toBe('');
  });
});
