// Port of the Odoo HTML emptiness check the request wizard uses for its
// comment block.
// Source: odoo-old/odoo/tools/mail.py (is_html_empty:532-547).

// A font-awesome or oi icon is content even without text (mail.py:541).
const ICON_REGEX =
  /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;
// Formatting tags whose removal leaves the real content (mail.py:542).
const FORMATTING_TAG_REGEX =
  /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;

// Common named entities of Python's html.unescape. The full HTML5 table is
// not ported (see docs/diff/base_install_request.md).
const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};
const CHARREF_REGEX = /&(?:#([0-9]+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z][a-zA-Z0-9]*));/g;

/** Python's html.unescape for numeric references and the common named ones. */
function unescapeHtml(text: string): string {
  return text.replace(CHARREF_REGEX, (match, decimal?: string, hex?: string, name?: string) => {
    if (name !== undefined) {
      return NAMED_ENTITIES[name] ?? match;
    }
    const codePoint = hex !== undefined ? Number.parseInt(hex, 16) : Number(decimal);
    if (codePoint === 0 || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
      return '\ufffd';
    }
    return String.fromCodePoint(codePoint);
  });
}

/** is_html_empty (mail.py:532-547): formatting-only markup counts as empty. */
export function isHtmlEmpty(htmlContent: string | null | undefined): boolean {
  if (!htmlContent) {
    return true;
  }
  const textContent = unescapeHtml(htmlContent.replace(FORMATTING_TAG_REGEX, ''));
  return textContent.trim() === '' && !ICON_REGEX.test(htmlContent);
}
