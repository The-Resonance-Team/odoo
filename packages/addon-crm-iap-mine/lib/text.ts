// Pure text helpers shared by the crm_iap_mine ports.
// Sources: odoo-old/odoo/tools/mail.py (`is_html_empty`:532-547) and CPython
// `textwrap.shorten` / `str.title` semantics.

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: '\u00a0',
  quot: '"',
};

const HTML_ENTITY = /&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g;
const HTML_FORMATTING_TAG =
  /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^'"]*['"]))*)(?:\s*>|\s*\/\s*>)/g;
const HTML_ICON =
  /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^'"]*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;

function decodeEntity(entity: string): string {
  const isHex = entity.startsWith('#x') || entity.startsWith('#X');
  const isDecimal = !isHex && entity.startsWith('#');
  if (isHex || isDecimal) {
    const code = Number.parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
    return Number.isInteger(code) && code <= 0x10ffff ? String.fromCodePoint(code) : `&${entity};`;
  }
  return NAMED_ENTITIES[entity.toLowerCase()] ?? `&${entity};`;
}

/** `html.unescape`, covering named, decimal and hexadecimal entities. */
export function unescapeHtml(value: string): string {
  return value.replace(HTML_ENTITY, (_match, entity: string) => decodeEntity(entity));
}

/**
 * `is_html_empty` (mail.py:532-547): no content, or only formatting tags with
 * style attributes or void content, is empty. An icon tag counts as content.
 */
export function isHtmlEmpty(htmlContent: string | null | undefined): boolean {
  if (!htmlContent) {
    return true;
  }
  const textContent = unescapeHtml(htmlContent.replace(HTML_FORMATTING_TAG, ''));
  return textContent.trim().length === 0 && !HTML_ICON.test(htmlContent);
}

/**
 * `textwrap.shorten(text, width, placeholder)`: collapse whitespace, return it
 * when it fits, otherwise keep whole words before the placeholder. Over-long
 * words break like `break_long_words=True`; hyphen splitting
 * (`break_on_hyphens`) is not reproduced.
 */
export function textwrapShorten(text: string, width: number, placeholder = ' [...]'): string {
  const collapsed = text.trim().split(/\s+/).join(' ');
  if (collapsed.length <= width) {
    return collapsed;
  }
  if (placeholder.trimStart().length > width) {
    throw new Error('placeholder too large for max width');
  }
  // Chunks of TextWrapper: words with the single spaces between them.
  const chunks: string[] = [];
  for (const [index, word] of collapsed.split(' ').entries()) {
    if (index > 0) {
      chunks.push(' ');
    }
    chunks.push(word);
  }
  const line: string[] = [];
  let lineLength = 0;
  while (chunks.length > 0 && lineLength + chunks[0].length <= width) {
    lineLength += chunks[0].length;
    line.push(chunks.shift() as string);
  }
  if (chunks.length > 0 && chunks[0].length > width) {
    // _handle_long_word with break_long_words=True.
    const spaceLeft = width - lineLength;
    if (spaceLeft > 0) {
      line.push(chunks[0].slice(0, spaceLeft));
      chunks[0] = chunks[0].slice(spaceLeft);
      lineLength += spaceLeft;
    }
  }
  if (line.length > 0 && line[line.length - 1].trim() === '') {
    lineLength -= line[line.length - 1].length;
    line.pop();
  }
  // max_lines=1: drop trailing chunks until the placeholder fits.
  while (line.length > 0) {
    const last = line[line.length - 1];
    if (last.trim() !== '' && lineLength + placeholder.length <= width) {
      return line.join('') + placeholder;
    }
    lineLength -= last.length;
    line.pop();
  }
  return placeholder.trimStart();
}

/**
 * Python `str.title()`: a cased character after an uncased one is
 * titlecased, otherwise lowercased. Multi-character titlecase mappings
 * (for example ß -> Ss) are not reproduced.
 */
export function pythonTitle(value: string): string {
  let result = '';
  let previousIsCased = false;
  for (const char of value) {
    result += previousIsCased ? char.toLowerCase() : char.toUpperCase();
    previousIsCased = char.toLowerCase() !== char.toUpperCase();
  }
  return result;
}
