// Pure ports of forum.post content filtering and the post-create checks.
// Source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):504-522 and
// odoo-old/addons/website_forum/controllers/website_forum.py:412-435.
// `is_html_empty` and `single_email_re` are core helpers:
// odoo-old/odoo/tools/mail.py:532-547 and :804.

export interface ContentUpdateValues {
  readonly content: string;
  readonly karma: number;
  readonly karmaDofollow: number;
  readonly karmaEditor: number;
}

export interface ContentUpdate {
  readonly content: string;
  readonly error: string | null;
}

/**
 * `_update_content` (:504-522): below the dofollow threshold links get
 * `rel="nofollow"`, and below the editor threshold images, links and
 * background-style URLs are refused.
 */
export function updateContent(values: ContentUpdateValues): ContentUpdate {
  let content = values.content;
  if (content && values.karma < values.karmaDofollow) {
    content = addNofollowToLinks(content);
  }
  if (values.karma < values.karmaEditor && hasForbiddenEditorMarkup(content)) {
    return {
      content,
      error: `${values.karmaEditor} karma required to post an image or link.`,
    };
  }
  return { content, error: null };
}

/** The link rewrite of `_update_content`: each `<a ...href="...">` becomes nofollow. */
export function addNofollowToLinks(content: string): string {
  // Odoo's greedy regex spans several anchors at once; each anchor is
  // rewritten independently here, which gives the same result for Odoo's
  // own test_forum_post_link.
  return content.replace(/<a\s[^>]*href="[^"]*"[^>]*>/g, (match) => {
    const url = /href="([^"]*)"/.exec(match)?.[1] ?? '';
    return `<a rel="nofollow" href="${url}">`;
  });
}

const FORBIDDEN_EDITOR_REGEXP =
  /(<img.*?>)|(<a[^>]*?href[^>]*?>)|(<[a-z|A-Z]+[^>]*style\s*=\s*['"][^'"]*\s*background[^:]*:[^url;]*url)/i;

/** The image/link/background-url filter of `_update_content`. */
export function hasForbiddenEditorMarkup(content: string): boolean {
  return FORBIDDEN_EDITOR_REGEXP.test(content);
}

const ICON_REGEX =
  /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;
const TAG_REGEX =
  /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;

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

/** `is_html_empty` (core mail.py:532-547): no text once formatting tags are stripped. */
export function isHtmlEmpty(htmlContent: string | null | undefined): boolean {
  if (!htmlContent) {
    return true;
  }
  const textContent = unescapeHtml(htmlContent.replace(TAG_REGEX, ''));
  return textContent.trim() === '' && !ICON_REGEX.test(htmlContent);
}

/** `ir.attachment._can_bypass_rights_on_media_dialog` (ir_attachment.py:9-17). */
export function canBypassMediaDialogRights(values: {
  readonly resModel: string;
  readonly resId: number | false;
  readonly canUseFullEditor: boolean;
}): boolean {
  return values.resModel === 'forum.post' && !!values.resId && values.canUseFullEditor;
}

/** `post_create` empty-content error (controller :423-435). */
export function postCreateContentError(
  content: string | false | null | undefined,
  hasParent: boolean,
): string | null {
  if (!isHtmlEmpty(content || '')) {
    return null;
  }
  return hasParent ? 'Reply should not be empty.' : 'Question should not be empty.';
}

/** `post.forum` email gate (controller :412-420): `tools.single_email_re`. */
export function isSingleEmail(email: string | false | null | undefined): boolean {
  if (!email) {
    return false;
  }
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/.test(email);
}
