// Pure ports of the mail.mail sending helpers of mass_mailing.
// Source: odoo-old/addons/mass_mailing/models/mail_mail.py
//   _prepare_outgoing_body   :36-62
//   _prepare_outgoing_list   :64-111
// and odoo-old/odoo/tools/mail.py URL_REGEX (514) and
// append_content_to_html (739-790). The mail server, the SMTP session and
// the mail.mail records stay with the caller.

import { isHtmlEmpty } from './html';

/** URL schemes never tracked: odoo/tools/mail.py URL_SKIP_PROTOCOL_REGEX (513). */
export const URL_SKIP_PROTOCOL_REGEX = 'mailto:|tel:|sms:';

/** One `href="url"` match: the whole attribute and the URL inside it. */
export interface HrefMatch {
  readonly href: string;
  readonly url: string;
}

/** `re.findall(URL_REGEX, body)` (odoo/tools/mail.py:514): href attributes, not mailto/tel/sms. */
export function findHrefUrls(body: string): HrefMatch[] {
  const regex = /\bhref=(['"])(?!(?:mailto:|tel:|sms:))([^'"]+)\1/g;
  const matches: HrefMatch[] = [];
  for (const match of body.matchAll(regex)) {
    matches.push({ href: match[0], url: match[2] });
  }
  return matches;
}

/**
 * The URL suffix of a shortened link: a http(s) href whose path starts with
 * /r/ becomes `${url}/m/${traceId}` (mail_mail.py:47-52).
 */
export function traceShortenedUrl(input: HrefMatch, traceId: number): string | null {
  const parsed = new URL(input.url, 'http://placeholder');
  if (parsed.protocol.startsWith('http') && parsed.pathname.startsWith('/r/')) {
    return input.href.replace(input.url, `${input.url}/m/${traceId}`);
  }
  return null;
}

/** The loop of `_prepare_outgoing_body` over all unique hrefs (mail_mail.py:44-55). */
export function applyTraceToShortenedLinks(body: string, traceId: number): string {
  const unique = new Map<string, HrefMatch>();
  for (const match of findHrefUrls(body)) {
    unique.set(match.href, match);
  }
  let result = body;
  for (const match of unique.values()) {
    const traced = traceShortenedUrl(match, traceId);
    if (traced !== null) {
      result = result.split(match.href).join(traced);
    }
  }
  return result;
}

/** The tracking pixel appended to the body (mail_mail.py:57-61). */
export function trackingImageHtml(trackingUrl: string): string {
  return `<img src="${trackingUrl}"/>`;
}

/** odoo/tools/mail.py plaintext2html is not needed: mass_mailing appends HTML. */
export function appendContentToHtml(html: string, content: string): string {
  let preparedContent = content.replace(/(<\/?(?:html|body|head|!\s*DOCTYPE)[^>]*>)/gi, '');
  preparedContent = `\n${preparedContent}\n`;
  const lowercasedHtml = html.replace(/(<\/?)(\w+)([ >])/g, (_match, open, tag, close) => {
    return `${open}${String(tag).toLowerCase()}${close}`;
  });
  let insertLocation = lowercasedHtml.indexOf('</body>');
  if (insertLocation === -1) {
    insertLocation = lowercasedHtml.indexOf('</html>');
  }
  if (insertLocation === -1) {
    return `${lowercasedHtml}${preparedContent}`;
  }
  return `${lowercasedHtml.slice(0, insertLocation)}${preparedContent}${lowercasedHtml.slice(insertLocation)}`;
}

export interface OutgoingBodyInput {
  readonly body: string | false | null;
  readonly hasMailing: boolean;
  readonly hasTraces: boolean;
  /** The first trace id, used in shortened links. */
  readonly traceId: number | null;
  readonly trackingUrl: string;
}

/**
 * `_prepare_outgoing_body` after super (mail_mail.py:36-62): only a non-empty
 * body of a mailing with traces gains the trace suffix and the tracking pixel.
 */
export function prepareOutgoingBody(input: OutgoingBodyInput): string {
  const body = input.body || '';
  if (!body || !input.hasMailing || !input.hasTraces) {
    return body;
  }
  const traced = input.traceId === null ? body : applyTraceToShortenedLinks(body, input.traceId);
  return appendContentToHtml(traced, trackingImageHtml(input.trackingUrl));
}

/**
 * `_filter_mail_mail_servers` (mail_mail.py:30-34): a mailing never uses a
 * personal server.
 */
export function filterMailServersForMailing<T extends { ownerUserId: number | false | null }>(
  mailServers: readonly T[],
  hasMailing: boolean,
): T[] {
  if (!hasMailing) {
    return [...mailServers];
  }
  return mailServers.filter((server) => !server.ownerUserId);
}

/**
 * `mail.render.mixin._render_template_postprocess` decision
 * (mail_render_mixin.py:10-21): shorten links only when the context asks for
 * it.
 */
export function shouldShortenLinksPostConvert(context: Readonly<Record<string, unknown>>): boolean {
  return Boolean(context.post_convert_links);
}

/** `mail.render.mixin._should_track_node` (mail_render_mixin.py:23-27). */
export function shouldTrackNode(hasNoTrackingAttribute: boolean): boolean {
  return !hasNoTrackingAttribute;
}

/** Headers added by `_prepare_outgoing_list` (mail_mail.py:103-108). */
export function computeOutgoingHeaders(unsubscribeOneclickUrl: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${unsubscribeOneclickUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    Precedence: 'list',
    'X-Auto-Response-Suppress': 'OOF',
  };
}

/**
 * The body substitutions of `_prepare_outgoing_list` (mail_mail.py:86-100):
 * the generic unsubscribe link is replaced by the recipient-specific one
 * unless this is a test mailing; the generic view link is always replaced.
 */
export function replaceGenericLinks(input: {
  body: string | false | null;
  baseUrl: string;
  unsubscribeUrl: string;
  viewUrl: string;
  isTestMailing: boolean;
}): string | false {
  if (isHtmlEmpty(input.body)) {
    return input.body || false;
  }
  let body = input.body as string;
  const unsubscribePlaceholder = `${input.baseUrl}/unsubscribe_from_list`;
  if (body.includes(unsubscribePlaceholder) && !input.isTestMailing) {
    body = body.split(unsubscribePlaceholder).join(input.unsubscribeUrl);
  }
  const viewPlaceholder = `${input.baseUrl}/view`;
  if (body.includes(viewPlaceholder)) {
    body = body.split(viewPlaceholder).join(input.viewUrl);
  }
  return body;
}
