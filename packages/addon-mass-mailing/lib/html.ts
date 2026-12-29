// Pure HTML helpers used by mass_mailing.
// Source: odoo-old/odoo/tools/mail.py is_html_empty:532-546, and
// odoo-old/addons/mass_mailing/models/mailing.py image_re/mso_re:31-35.

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: '\u00a0',
  quot: '"',
};

/** html.unescape for named and numeric references. */
export function unescapeHtmlEntities(text: string): string {
  return text.replace(/&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, entity) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isNaN(code) ? match : String.fromCodePoint(code);
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isNaN(code) ? match : String.fromCodePoint(code);
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

/**
 * `is_html_empty` (odoo/tools/mail.py:532-546): true when no text content is
 * left after removing formatting tags, and no font-awesome/oi icon is present.
 */
export function isHtmlEmpty(htmlContent: string | false | null | undefined): boolean {
  if (!htmlContent) {
    return true;
  }
  const iconRe =
    /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;
  const tagRe =
    /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;
  const textContent = unescapeHtmlEntities(htmlContent.replace(tagRe, ''));
  return !textContent.trim() && !iconRe.test(htmlContent);
}

/** Odoo `image_re` (mailing.py:33): inline base64 images in img src attributes. */
export const INLINE_IMAGE_RE = /^data:(image\/[A-Za-z]+);base64,(.*)/;

/** Odoo `mso_re` (mailing.py:36): the content of an MSO conditional comment. */
export const MSO_COMMENT_RE = /\[if mso\]>[\s\S]*<!\[endif\]/;

/** `image_re.match(src)`: the mimetype and base64 payload, or null. */
export function matchInlineImage(src: string): { mimetype: string; base64: string } | null {
  const match = src.match(INLINE_IMAGE_RE);
  if (!match) {
    return null;
  }
  return { mimetype: match[1], base64: match[2] };
}
