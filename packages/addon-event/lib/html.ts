// Odoo `is_html_empty`, used by event.event note and ticket instructions.
// Source: odoo-old/odoo/tools/mail.py (pinned 67611077d3ee):532-547.
// A content is empty when it has no text once the formatting tags Odoo strips
// are removed and it contains no font-awesome style icon.

const ICON_REGEX =
  /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;
const TAG_REGEX =
  /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;

/** `html.unescape` for the entities a rich-text editor produces. */
function unescapeHtml(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (lower.startsWith('#')) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    const named: Record<string, string> = {
      amp: '&',
      lt: '<',
      gt: '>',
      quot: '"',
      apos: "'",
      nbsp: '\u00a0',
    };
    return named[lower] ?? match;
  });
}

/** `is_html_empty` (mail.py:532-547). */
export function isHtmlEmpty(htmlContent: string | null | undefined): boolean {
  if (!htmlContent) {
    return true;
  }
  const textContent = unescapeHtml(htmlContent.replace(TAG_REGEX, ''));
  return textContent.trim() === '' && !ICON_REGEX.test(htmlContent);
}
