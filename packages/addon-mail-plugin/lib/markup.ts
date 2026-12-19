// markupsafe.escape (markupsafe/_native.py), the escaping Markup.__mod__
// applies to plain arguments in mail_plugin's message body builders
// (controllers/mail_plugin.py:167-173).

/** Escape a plain string the way markupsafe escapes it: & first, then > < ' ". */
export function escapeMarkup(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/>/g, '&gt;')
    .replace(/</g, '&lt;')
    .replace(/'/g, '&#39;')
    .replace(/"/g, '&#34;');
}
