// Pure port of the Odoo 20 HTML helpers used by mail.message computes.
// Source: odoo-old/odoo/tools/mail.py (is_html_empty:532-547,
// html_to_inner_content:597-611) and its module regexes (:522-524).

// HTML_NEWLINES_REGEX (mail.py:523): opening block tags and newlines become
// spaces. Closing tags are not matched, as in Odoo.
const HTML_NEWLINES_REGEX = /<(div|p|br|tr)[^>]*>|\n/g;
// HTML_TAGS_REGEX (mail.py:524): every remaining tag is removed.
const HTML_TAGS_REGEX = /<.*?>/g;
const SPACES_OR_TABS_REGEX = / {2,}|\t/g;

// is_html_empty (mail.py:532-547): formatting-only tags do not count as
// content, but a font-awesome/oindex icon does.
const ICON_REGEX =
  /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;
const FORMATTING_TAG_REGEX =
  /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;

// Common named entities of Python's html.unescape. The full HTML5 table is
// not ported (see docs/diff/mail-message.md): unknown names stay verbatim.
const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
  hellip: '\u2026',
  mdash: '\u2014',
  ndash: '\u2013',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  laquo: '\u00ab',
  raquo: '\u00bb',
  bull: '\u2022',
  middot: '\u00b7',
  deg: '\u00b0',
  plusmn: '\u00b1',
  times: '\u00d7',
  divide: '\u00f7',
  frac12: '\u00bd',
  frac14: '\u00bc',
  frac34: '\u00be',
  sup2: '\u00b2',
  sup3: '\u00b3',
  micro: '\u00b5',
  para: '\u00b6',
  sect: '\u00a7',
  euro: '\u20ac',
  pound: '\u00a3',
  yen: '\u00a5',
  cent: '\u00a2',
  shy: '\u00ad',
  ensp: '\u2002',
  emsp: '\u2003',
  thinsp: '\u2009',
  zwnj: '\u200c',
  zwj: '\u200d',
  larr: '\u2190',
  rarr: '\u2192',
  uarr: '\u2191',
  darr: '\u2193',
  harr: '\u2194',
  le: '\u2264',
  ge: '\u2265',
  ne: '\u2260',
  asymp: '\u2248',
  infin: '\u221e',
  minus: '\u2212',
  sum: '\u2211',
  dagger: '\u2020',
  Dagger: '\u2021',
  permil: '\u2030',
  prime: '\u2032',
  Prime: '\u2033',
  agrave: '\u00e0',
  aacute: '\u00e1',
  acirc: '\u00e2',
  atilde: '\u00e3',
  auml: '\u00e4',
  aring: '\u00e5',
  aelig: '\u00e6',
  ccedil: '\u00e7',
  egrave: '\u00e8',
  eacute: '\u00e9',
  ecirc: '\u00ea',
  euml: '\u00eb',
  igrave: '\u00ec',
  iacute: '\u00ed',
  icirc: '\u00ee',
  iuml: '\u00ef',
  ntilde: '\u00f1',
  ograve: '\u00f2',
  oacute: '\u00f3',
  ocirc: '\u00f4',
  otilde: '\u00f5',
  ouml: '\u00f6',
  oslash: '\u00f8',
  ugrave: '\u00f9',
  uacute: '\u00fa',
  ucirc: '\u00fb',
  uuml: '\u00fc',
  yacute: '\u00fd',
  yuml: '\u00ff',
  szlig: '\u00df',
};

// Python html._invalid_codepoints (126 values): C0 controls and DEL/C1,
// the noncharacters U+FDD0-U+FDEF, and the last two code points of every
// plane. A numeric reference to one of them becomes the empty string.
const INVALID_CODEPOINTS: ReadonlySet<number> = (() => {
  const values = new Set<number>();
  for (const [start, end] of [
    [0x1, 0x8],
    [0xb, 0xb],
    [0xe, 0x1f],
    [0x7f, 0x9f],
    [0xfdd0, 0xfdef],
  ] as const) {
    for (let value = start; value <= end; value += 1) values.add(value);
  }
  for (let plane = 0; plane <= 0x10; plane += 1) {
    values.add(plane * 0x10000 + 0xfffe);
    values.add(plane * 0x10000 + 0xffff);
  }
  return values;
})();

// HTML5 numeric character references that map to a different code point.
const INVALID_CHARREFS: Readonly<Record<number, string>> = {
  0x80: '\u20ac',
  0x82: '\u201a',
  0x83: '\u0192',
  0x84: '\u201e',
  0x85: '\u2026',
  0x86: '\u2020',
  0x87: '\u2021',
  0x88: '\u02c6',
  0x89: '\u2030',
  0x8a: '\u0160',
  0x8b: '\u2039',
  0x8c: '\u0152',
  0x8e: '\u017d',
  0x91: '\u2018',
  0x92: '\u2019',
  0x93: '\u201c',
  0x94: '\u201d',
  0x95: '\u2022',
  0x96: '\u2013',
  0x97: '\u2014',
  0x98: '\u02dc',
  0x99: '\u2122',
  0x9a: '\u0161',
  0x9b: '\u203a',
  0x9c: '\u0153',
  0x9e: '\u017e',
  0x9f: '\u0178',
};

const CHARREF_REGEX = /&(?:#([0-9]+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z][a-zA-Z0-9]*));/g;

/** Port of Python's html.unescape for numeric and common named references. */
export function unescapeHtml(text: string): string {
  return text.replace(CHARREF_REGEX, (match, decimal?: string, hex?: string, name?: string) => {
    if (name !== undefined) {
      return NAMED_ENTITIES[name] ?? match;
    }
    const codePoint = hex !== undefined ? Number.parseInt(hex, 16) : Number(decimal);
    const mapped = INVALID_CHARREFS[codePoint];
    if (mapped !== undefined) {
      return mapped;
    }
    if (codePoint === 0 || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
      return '\ufffd';
    }
    if (INVALID_CODEPOINTS.has(codePoint)) {
      return '';
    }
    return String.fromCodePoint(codePoint);
  });
}

/** is_html_empty (mail.py:532-547). */
export function isHtmlEmpty(htmlContent: string | null | undefined): boolean {
  if (!htmlContent) {
    return true;
  }
  const textContent = unescapeHtml(htmlContent.replace(FORMATTING_TAG_REGEX, ''));
  return textContent.trim() === '' && !ICON_REGEX.test(htmlContent);
}

/**
 * html_to_inner_content (mail.py:597-611): tags and excessive whitespace are
 * removed, block tags and newlines become spaces, entities are unescaped.
 * Odoo sanitizes non-Markup input first; the mail.message body field is
 * already sanitized on write and read as Markup, so this port assumes
 * sanitized input and never runs html_sanitize.
 */
export function htmlToInnerContent(html: string | null | undefined): string {
  if (isHtmlEmpty(html)) {
    return '';
  }
  let processed = (html as string).replace(HTML_NEWLINES_REGEX, ' ');
  processed = processed.replace(HTML_TAGS_REGEX, '');
  processed = processed.replace(SPACES_OR_TABS_REGEX, ' ');
  processed = processed.replace(/\u00a0/g, ' ');
  processed = unescapeHtml(processed);
  return processed.trim();
}
