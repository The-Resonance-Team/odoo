// HTML composition helpers of the website task form plans.
// Sources: odoo-old/odoo/addons/base/models/ir_qweb_fields.py:22-37 (nl2br,
// nl2br_enclose) and markupsafe's escape semantics. The addon imports them in
// odoo-old/addons/website_project/controllers/main.py:6. html2plaintext
// (odoo/tools/mail.py:617) is not ported: callers pass the plain text.

/** Escape like markupsafe.escape: '&' first, then '<', '>', "'" and '"'. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/**
 * `nl2br` (ir_qweb_fields.py:22-27): HTML-escape the string, then turn every
 * newline into `<br>\n`.
 */
export function nl2br(value: string): string {
  return escapeHtml(value).replaceAll('\n', '<br>\n');
}

/**
 * `nl2br_enclose` (ir_qweb_fields.py:29-37): the nl2br content wrapped in an
 * enclosure tag; the tag itself is trusted markup.
 */
export function nl2brEnclose(value: string, enclosureTag = 'div'): string {
  return `<${enclosureTag}>${nl2br(value)}</${enclosureTag}>`;
}

/** A string and whether it is trusted markup (Odoo's `Markup`) or plain text. */
export interface MarkupValue {
  readonly text: string;
  readonly markup: boolean;
}

/** One piece of a concatenation; a trusted piece is Odoo `Markup`. */
export interface MarkupPart {
  readonly text: string;
  readonly trusted: boolean;
}

/**
 * Concatenate the way Python's `Markup + str` does: once a trusted part is
 * seen the accumulator is Markup and each later plain part is escaped exactly
 * once; before that the accumulator is a plain str and nothing is escaped.
 */
export function concatMarkup(parts: readonly MarkupPart[]): MarkupValue {
  let text = '';
  let markup = false;
  for (const part of parts) {
    text += markup && !part.trusted ? escapeHtml(part.text) : part.text;
    markup ||= part.trusted;
  }
  return { text, markup };
}

/**
 * `nl2br` applied to a value that may already be Markup: only a plain str is
 * escaped, then newlines become `<br>\n` (ir_qweb_fields.py:22-27).
 */
export function nl2brMarkup(value: MarkupValue): string {
  const text = value.markup ? value.text : escapeHtml(value.text);
  return text.replaceAll('\n', '<br>\n');
}
