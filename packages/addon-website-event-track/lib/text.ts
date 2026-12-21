// Text helpers used by the speaker biography and the calendar description.
// Sources (pinned 67611077d3ee):
//   odoo/tools/mail.py:521-524, 532-545, 597-610
//     (HTML_TAGS_REGEX, HTML_NEWLINES_REGEX, is_html_empty, html_to_inner_content)
//   CPython textwrap.shorten, used at
//     odoo-old/addons/website_event_track/models/event_track.py:713-720
// `html_to_inner_content` sanitizes non-Markup input first; the port assumes
// sanitized input like the mail package (the sanitizer is the caller's).

const ICON_REGEX =
  /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;
const FORMATTING_TAG_REGEX =
  /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;
const HTML_NEWLINES_REGEX = /<(div|p|br|tr)[^>]*>|\n/g;
const HTML_TAGS_REGEX = /<.*?>/g;
const SPACES_OR_TABS_REGEX = / {2,}|\t/g;

/** markupsafe.escape: the substitutions Markup.__mod__ applies to str args. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/>/g, '&gt;')
    .replace(/</g, '&lt;')
    .replace(/'/g, '&#39;')
    .replace(/"/g, '&#34;');
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: '\u00a0',
  quot: '"',
};

/** `html.unescape` for numeric references and the common named entities. */
export function unescapeHtml(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

/** `is_html_empty` (mail.py:532-545): only void formatting tags or an icon. */
export function isHtmlEmpty(html: string | null | undefined): boolean {
  if (!html) return true;
  const textContent = unescapeHtml(html.replace(FORMATTING_TAG_REGEX, ''));
  return textContent.trim() === '' && !ICON_REGEX.test(html);
}

/** `html_to_inner_content` (mail.py:597-610) on already-sanitized input. */
export function htmlToInnerContent(html: string | null | undefined): string {
  if (isHtmlEmpty(html)) return '';
  let processed = (html as string).replace(HTML_NEWLINES_REGEX, ' ');
  processed = processed.replace(HTML_TAGS_REGEX, '');
  processed = processed.replace(SPACES_OR_TABS_REGEX, ' ');
  processed = processed.replace(/\u00a0/g, ' ');
  return unescapeHtml(processed).trim();
}

/**
 * CPython `textwrap.shorten(text, width, placeholder)`: whitespace is
 * collapsed, text that fits is returned as is, otherwise whole words are kept
 * while they fit in `width - len(placeholder)` and the placeholder is
 * appended. The default placeholder is `' [...]'`.
 */
export function shorten(text: string, width: number, placeholder = ' [...]'): string {
  const collapsed = text.trim().split(/\s+/).filter(Boolean).join(' ');
  if (collapsed.length <= width) return collapsed;
  const maxWidth = width - placeholder.length;
  if (maxWidth < 0) throw new RangeError('placeholder too large for max width');
  const kept: string[] = [];
  let used = 0;
  for (const word of collapsed.split(' ')) {
    const next = kept.length === 0 ? word.length : used + 1 + word.length;
    if (next > maxWidth) break;
    kept.push(word);
    used = next;
  }
  if (kept.length === 0) return placeholder.trim();
  return kept.join(' ') + placeholder;
}
