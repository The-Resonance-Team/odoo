// Markup helpers shared by the hr_skills_slides chatter messages.
// Sources: markupsafe (escape and Markup.__mod__) and Odoo's get_text_alias
// (odoo-old/odoo/tools/translate.py:1138-1142, :981-1018).
//
// The messages are built as
//   _('... %s', Markup('<a href="%(link)s">%(course)s</a>') % {...})
// The Markup template escapes the substituted channel name and URL
// (Markup.__mod__ wraps each argument with Markup.escape), and the outer
// gettext call formats the already-safe Markup into the sentence without
// escaping it again. The translation lookup itself is the caller's.

/**
 * markupsafe.escape: & first, then > < ' " (markupsafe/_native.py). The
 * channel name and URL of the link are user data and are escaped this way.
 */
export function escapeMarkup(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/>/g, '&gt;')
    .replace(/</g, '&lt;')
    .replace(/'/g, '&#39;')
    .replace(/"/g, '&#34;');
}

/**
 * `Markup('<a href="%(link)s">%(course)s</a>') % {'link': url, 'course': name}`:
 * the href and the link text are escaped, the anchor markup is not.
 */
export function courseLink(channelName: string, channelUrl: string): string {
  return `<a href="${escapeMarkup(channelUrl)}">${escapeMarkup(channelName)}</a>`;
}
