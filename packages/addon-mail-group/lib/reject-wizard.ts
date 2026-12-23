// Pure ports of the reject wizard decisions.
// Source: odoo-old/addons/mail_group/wizard/mail_group_message_reject.py
//   _compute_subject   :19-22
//   _compute_send_email:24-27
//   action_send_mail   :29-43
// The wizard record, its views and the message writes stay in the caller.

/** `_compute_subject` (mail_group_message_reject.py:19-22). */
export function rejectWizardSubject(subject: string | false | null | undefined): string {
  return `Re: ${subject || ''}`;
}

const HTML_TAG_RE =
  /<\s*\/?(?:p|div|section|span|br|b|i|font)\b(?:(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"]))*)(?:\s*>|\s*\/\s*>)/g;
const HTML_ICON_RE =
  /<\s*(i|span)\b(\s+[A-Za-z_-][A-Za-z0-9-_]*(\s*=\s*['"][^"']*['"])?)*\s*\bclass\s*=\s*["'][^"']*\b(fa|fab|fad|far|oi)\b/;

const HTML_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

function unescapeHtml(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (/^#x/i.test(entity)) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(parseInt(entity.slice(1), 10));
    return HTML_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/**
 * `tools.is_html_empty` (odoo/tools/mail.py:532-545): no content besides
 * formatting tags and style attributes, and no font-awesome/oi icon.
 */
export function isHtmlEmpty(html: string | false | null | undefined): boolean {
  if (!html) return true;
  const text = unescapeHtml(html.replace(HTML_TAG_RE, ''));
  return !text.trim() && !HTML_ICON_RE.test(html);
}

/** `_compute_send_email` (mail_group_message_reject.py:24-27). */
export function rejectWizardSendEmail(body: string | false | null | undefined): boolean {
  return !isHtmlEmpty(body);
}

export type RejectWizardAction = 'reject' | 'ban';
export type RejectWizardPlan = 'rejectWithComment' | 'reject' | 'banWithComment' | 'ban';

/**
 * `action_send_mail` (mail_group_message_reject.py:29-43): the message method
 * the wizard calls from its action and whether a comment email is sent.
 */
export function planRejectWizardAction(
  action: RejectWizardAction,
  sendEmail: boolean,
): RejectWizardPlan {
  if (action === 'reject') return sendEmail ? 'rejectWithComment' : 'reject';
  return sendEmail ? 'banWithComment' : 'ban';
}
