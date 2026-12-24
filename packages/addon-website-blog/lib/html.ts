// HTML helpers used by the website_blog port.
// Sources (pinned odoo-old 20.0 checkout, commit 67611077d3ee):
//   addons/website/tools.py  text_from_html :70-95, images_from_html :161-171
//   addons/website_blog/models/website_blog.py  _default_content :186-195
// The lxml tree is replaced by a small tag scanner: the filters that matter
// (script, style, svg, css_non_editable_mode_hidden) are applied, and the
// remaining text nodes are joined with a space like itertext().

/** markupsafe.escape: & < > ' " become entities. */
export function htmlEscape(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

const SKIPPED_TAGS = new Set(['script', 'style', 'svg']);
const HIDDEN_CLASS = 'css_non_editable_mode_hidden';

function hasHiddenClass(attributes: string): boolean {
  const match = /class\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i.exec(attributes);
  return !!match && (match[1] ?? '').includes(HIDDEN_CLASS);
}

/**
 * text_from_html (website/tools.py:70-95): the plain text of an HTML
 * fragment, without script/style/svg or hidden-editor elements.
 * collapseWhitespace mirrors the caller's second argument.
 */
export function textFromHtml(html: string, collapseWhitespace = false): string {
  const chunks: string[] = [];
  const skipStack: string[] = [];
  const tagRe = /<(\/?)([a-zA-Z][\w:-]*)([^>]*)>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const pushText = (text: string) => {
    if (skipStack.length === 0 && text) {
      chunks.push(text);
    }
  };
  while ((match = tagRe.exec(html)) !== null) {
    pushText(html.slice(lastIndex, match.index));
    lastIndex = tagRe.lastIndex;
    const closing = match[1] === '/';
    const tag = (match[2] ?? '').toLowerCase();
    const attributes = match[3] ?? '';
    if (closing) {
      if (skipStack.at(-1) === tag) {
        skipStack.pop();
      }
      continue;
    }
    const selfClosing = attributes.trimEnd().endsWith('/');
    if (!selfClosing && (SKIPPED_TAGS.has(tag) || hasHiddenClass(attributes))) {
      skipStack.push(tag);
    }
  }
  pushText(html.slice(lastIndex));
  const content = chunks.join(' ');
  return collapseWhitespace ? content.replace(/\s+/g, ' ').trim() : content;
}

function hasNetloc(src: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(src) || src.startsWith('//');
}

/**
 * images_from_html (website/tools.py:161-171): img src values in document
 * order, data: URIs dropped, relative sources resolved against base_url and
 * duplicates removed. Absolute URLs are kept untouched because urljoin only
 * applies to base_url's scheme.
 */
export function imagesFromHtml(htmlFragment: string, baseUrl: string): string[] {
  if (!htmlFragment || !htmlFragment.trim()) {
    return [];
  }
  const seen = new Set<string>();
  const imgRe = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRe.exec(htmlFragment)) !== null) {
    const src = match[1] ?? match[2] ?? match[3] ?? '';
    if (!src || src.startsWith('data:')) {
      continue;
    }
    seen.add(hasNetloc(src) ? src : new URL(src, baseUrl).href);
  }
  return [...seen];
}
