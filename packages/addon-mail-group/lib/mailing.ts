// Pure ports of the mailing decisions of mail.group: member recipients,
// SMTP headers, footer values and the subscription URLs.
// Source: odoo-old/addons/mail_group/models/mail_group.py
//   GROUP_SEND_BATCH_SIZE       :24-25
//   _notify_members             :410-486
//   _generate_action_url        :661-677
//   _generate_action_token      :679-690
//   _get_email_unsubscribe_url  :705-713
//   _clean_email_body           :524-534
// Mail creation, HMAC signing, QWeb rendering and HTTP stay in the caller.

import { emailNormalize } from './email';

/** `GROUP_SEND_BATCH_SIZE` (mail_group.py:24-25). */
export const GROUP_SEND_BATCH_SIZE = 500;

/** Id marker of the mailing footer removed from incoming bodies (mail_group.py:530). */
export const MAIL_GROUP_FOOTER_ID = 'o_mg_message_footer';

/** `get_int('mail.session.batch.size') or GROUP_SEND_BATCH_SIZE` (mail_group.py:435). */
export function mailingBatchSize(configBatchSize: number | false | null | undefined): number {
  return configBatchSize || GROUP_SEND_BATCH_SIZE;
}

export interface MemberEmailLike {
  readonly email?: string | false | null;
}

export interface MailingRecipient {
  readonly email: string;
  readonly emailNormalized: string;
}

/**
 * The member email dict of `_notify_members` (mail_group.py:420-423):
 * normalized email to original email. A falsy normalized address is the empty
 * key, like Python's False key, and a later duplicate wins the value.
 */
export function memberEmailMap(members: readonly MemberEmailLike[]): Map<string, string> {
  const result = new Map<string, string>();
  for (const member of members) {
    result.set(emailNormalize(member.email) || '', member.email || '');
  }
  return result;
}

/**
 * `_notify_members` recipient batches (mail_group.py:420-436): one address per
 * normalized email, the author skipped, split every batch size.
 */
export function planMailingBatches(
  members: readonly MemberEmailLike[],
  authorEmailNormalized: string | false | null | undefined,
  batchSize: number,
): MailingRecipient[][] {
  const author = authorEmailNormalized || '';
  const entries = [...memberEmailMap(members)].filter(([normalized]) => normalized !== author);
  const size = batchSize > 0 ? batchSize : GROUP_SEND_BATCH_SIZE;
  const batches: MailingRecipient[][] = [];
  for (let index = 0; index < entries.length; index += size) {
    batches.push(
      entries
        .slice(index, index + size)
        .map(([emailNormalized, email]) => ({ emailNormalized, email })),
    );
  }
  return batches;
}

/** Python's `quote`, which werkzeug's url_quote uses for the List-Subscribe header. */
function quote(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** Python's `quote_plus`, which werkzeug's url_encode uses for query values. */
function quotePlus(value: string): string {
  return quote(value).replace(/%20/g, '+');
}

function urlEncode(values: Readonly<Record<string, string>>): string {
  return Object.entries(values)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`)
    .join('&');
}

/** `tools.urls.urljoin` for an absolute base URL. */
function urlJoin(baseUrl: string, path: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return new URL(path.replace(/^\//, ''), base).toString();
}

/**
 * The action choice of the portal interaction (static/src/interactions/
 * mail_group.js): unsubscribe when already a member or when the URL forces it.
 */
export function subscriptionAction(
  isMember: boolean,
  forceUnsubscribe: boolean,
): 'subscribe' | 'unsubscribe' {
  return isMember || forceUnsubscribe ? 'unsubscribe' : 'subscribe';
}

/**
 * The member counter update of the same interaction: added increments,
 * removed decrements and never goes below zero, other responses do nothing.
 */
export function nextMembersCount(current: number, response: string): number {
  const count = Number.isFinite(current) ? current : 0;
  if (response === 'added') return count + 1;
  if (response === 'removed') return Math.max(count - 1, 0);
  return count;
}

export interface MailingHeaderInput {
  readonly baseUrl: string;
  readonly groupSlug: string;
  readonly groupName?: string;
  readonly aliasEmail?: string | false | null;
  readonly memberEmail?: string | false | null;
  readonly unsubscribeUrl: string;
  readonly parentMessageId?: string | false | null;
  /** `_notify_by_email_get_headers()` from mail.thread, not ported. */
  readonly extraHeaders?: Readonly<Record<string, string>>;
}

/**
 * The SMTP headers of `_notify_members` (mail_group.py:440-466), in Odoo's
 * English values. The `List-*` URLs are built from the caller's base URL and
 * slug (`ir.http._slug` is not ported).
 */
export function mailingHeaders(input: MailingHeaderInput): Record<string, string> {
  const groupUrl = `${input.baseUrl}/groups/${input.groupSlug}`;
  const headers: Record<string, string> = {
    ...input.extraHeaders,
    'List-Archive': `<${groupUrl}>`,
    'List-Subscribe': `<${input.baseUrl}/groups?email=${quote(input.memberEmail || '')}>`,
    'List-Unsubscribe': `<${input.unsubscribeUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    Precedence: 'list',
    'X-Auto-Response-Suppress': 'OOF',
  };
  if (input.aliasEmail) {
    headers['List-Id'] = `<${input.aliasEmail}>`;
    headers['List-Post'] = `<mailto:${input.aliasEmail}>`;
    headers['X-Forge-To'] = `"${input.groupName ?? ''}" <${input.aliasEmail}>`;
  }
  if (input.parentMessageId) {
    headers['In-Reply-To'] = input.parentMessageId;
  }
  return headers;
}

export interface FooterTemplateValues {
  readonly mailto: string;
  readonly group_url: string;
  readonly unsub_label: string;
  readonly unsub_url: string;
}

/** QWeb values of the footer (mail_group.py:469-474). */
export function footerTemplateValues(input: {
  readonly baseUrl: string;
  readonly groupSlug: string;
  readonly aliasEmail?: string | false | null;
  readonly unsubscribeUrl: string;
}): FooterTemplateValues {
  return {
    mailto: input.aliasEmail || '',
    group_url: `${input.baseUrl}/groups/${input.groupSlug}`,
    unsub_label: `${input.baseUrl}/groups?unsubscribe`,
    unsub_url: input.unsubscribeUrl,
  };
}

/** `_get_email_unsubscribe_url` (mail_group.py:705-713) after the HMAC token. */
export function unsubscribeOneclickUrl(
  baseUrl: string,
  groupId: number,
  emailTo: string,
  token: string,
): string {
  const params = urlEncode({ email: emailTo, token });
  return urlJoin(baseUrl, `group/${groupId}/unsubscribe_oneclick?${params}`);
}

export type SubscriptionAction = 'subscribe' | 'unsubscribe';

/**
 * `_generate_action_token` (mail_group.py:679-690) up to the HMAC: the action
 * must be known and the email valid. The token signature stays in the caller.
 */
export function prepareActionToken(
  action: string,
  email: string | false | null | undefined,
): { readonly action: SubscriptionAction; readonly email: string } | { readonly error: string } {
  if (action !== 'subscribe' && action !== 'unsubscribe') {
    return { error: `Invalid action for URL generation (${action})` };
  }
  const normalized = emailNormalize(email);
  if (!normalized) {
    return { error: `Email ${email ?? ''} is invalid` };
  }
  return { action, email: normalized };
}

/**
 * `_generate_action_url` (mail_group.py:661-677): the confirmation URL keeps
 * the given email in the query while the token signs its normalized form.
 */
export function subscriptionConfirmUrl(input: {
  readonly baseUrl: string;
  readonly groupId: number;
  readonly email: string | false | null | undefined;
  readonly action: string;
  readonly token: string;
}): { readonly url: string } | { readonly error: string } {
  const prepared = prepareActionToken(input.action, input.email);
  if ('error' in prepared) return prepared;
  const query = urlEncode({
    group_id: String(input.groupId),
    email: input.email || '',
    token: input.token,
  });
  return { url: urlJoin(input.baseUrl, `/group/${prepared.action}-confirm?${query}`) };
}

function findFooterOpenTag(html: string): { readonly start: number; readonly end: number } | null {
  const openTag = /<div\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = openTag.exec(html))) {
    const id = match[0].match(/\bid\s*=\s*(["'])(.*?)\1/is);
    if (id && id[2].includes(MAIL_GROUP_FOOTER_ID)) {
      return { start: match.index, end: match.index + match[0].length };
    }
  }
  return null;
}

function findMatchingDivEnd(html: string, from: number): number {
  const tag = /<\/?div\b[^>]*>/gi;
  tag.lastIndex = from;
  let depth = 1;
  let match: RegExpExecArray | null;
  while ((match = tag.exec(html))) {
    if (match[0].startsWith('</')) depth -= 1;
    else if (!match[0].endsWith('/>')) depth += 1;
    if (depth === 0) return match.index + match[0].length;
  }
  return -1;
}

/**
 * `_clean_email_body` (mail_group.py:524-534): remove every div whose id
 * contains the footer marker, children included. Odoo round-trips through
 * lxml and re-serializes the tree; the port edits the string and keeps the
 * rest byte-for-byte, so malformed HTML can differ.
 */
export function cleanEmailBody(html: string | false | null | undefined): string {
  let result = html || '';
  for (let guard = 0; guard < 100; guard += 1) {
    const footer = findFooterOpenTag(result);
    if (!footer) break;
    const end = findMatchingDivEnd(result, footer.end);
    if (end < 0) break;
    result = result.slice(0, footer.start) + result.slice(end);
  }
  return result;
}
