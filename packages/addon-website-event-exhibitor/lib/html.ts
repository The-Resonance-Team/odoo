// HTML emptiness predicate used by the sponsor description compute.
// Source: odoo-old/odoo/tools/mail.py (pinned 67611077d3ee)
//   is_html_empty :532-545
// Ported because event_sponsor._compute_website_description (:119-123)
// depends on it; the addon itself does not define it.

const ICON_RE =
  /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;

const TAG_RE =
  /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: '\u00a0',
  quot: '"',
};

function unescapeHtml(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** `is_html_empty`: true without content or with only void formatting tags. */
export function isHtmlEmpty(htmlContent: string | null | undefined): boolean {
  if (!htmlContent) return true;
  const textContent = unescapeHtml(htmlContent.replace(TAG_RE, ''));
  return !textContent.trim() && !ICON_RE.test(htmlContent);
}
