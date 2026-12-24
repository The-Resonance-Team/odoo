// Pure port of html_to_text.
// Source: odoo-old/addons/html_editor/models/ir_qweb_fields.py:478-581
// (commit 67611077d3ee). lxml elements are replaced by a plain node shape;
// the browser/server element stays with the caller.

export interface HtmlNodeLike {
  tag: string;
  text?: string | null;
  children?: readonly HtmlNodeLike[];
  tail?: string | null;
}

const PADDED_BLOCK = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

// MDN block-level elements minus p.
const MISC_BLOCK = new Set([
  'address',
  'article',
  'aside',
  'audio',
  'blockquote',
  'canvas',
  'dd',
  'dl',
  'div',
  'figcaption',
  'figure',
  'footer',
  'form',
  'header',
  'hgroup',
  'hr',
  'ol',
  'output',
  'pre',
  'section',
  'tfoot',
  'ul',
  'video',
]);

type OutputItem = string | number;

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ');
}

function* realizePadding(items: Iterable<OutputItem>): Generator<string> {
  let padding = 0;
  for (const item of items) {
    if (typeof item === 'number') {
      padding = Math.max(padding, item);
      continue;
    }
    if (padding) {
      yield '\n'.repeat(padding);
      padding = 0;
    }
    yield item;
  }
  // Leftover padding is irrelevant: the output is stripped.
}

function wrap(element: HtmlNodeLike, output: OutputItem[], wrapper: string | number = ''): void {
  output.push(wrapper);
  if (element.text) {
    output.push(collapseWhitespace(element.text));
  }
  for (const child of element.children ?? []) {
    elementToText(child, output);
  }
  output.push(wrapper);
}

function elementToText(element: HtmlNodeLike, output: OutputItem[]): void {
  if (element.tag === 'br') {
    output.push('\n');
  } else if (PADDED_BLOCK.has(element.tag)) {
    wrap(element, output, 2);
  } else if (MISC_BLOCK.has(element.tag)) {
    wrap(element, output, 1);
  } else {
    wrap(element, output);
  }
  if (element.tail) {
    output.push(collapseWhitespace(element.tail));
  }
}

/**
 * Convert HTML content with HTML-specified line breaks (br, p, div, ...) into
 * roughly equivalent text: p and headings get two newlines around them, br a
 * single newline, other block elements one newline, inline elements none.
 */
export function htmlToText(element: HtmlNodeLike): string {
  const output: OutputItem[] = [];
  wrap(element, output);
  const text = [...realizePadding(output)].join('').trim();
  return text.replace(/[ \t\r\f]*\n[ \t\r\f]*/g, '\n');
}
