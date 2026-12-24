// Pure port of the link detection helpers.
// Source: odoo-old/addons/html_editor/static/src/main/link/utils.js
// (commit 67611077d3ee). DOM anchors are replaced by their href string.

import { TLD_WHITELIST } from './tlds';

const urlRegexBase = `|(?:www.))[-a-zA-Z0-9@:%._\\+~#=]{1,256}\\.[a-zA-Z][a-zA-Z0-9]{1,62}|(?:[-a-zA-Z0-9@:%._\\+~#=]{1,256}\\.(?:${TLD_WHITELIST.join(
  '|',
)})\\b))(?:(?:[/?#])[^\\s]*[^!.,})\\]'"\`\\s]|(?:[^!(){}.,[\\]'"\`\\s]+))?`;
const httpCapturedRegex = `(https?:\\/\\/)`;

export const URL_REGEX = new RegExp(`((?:(?:${httpCapturedRegex}${urlRegexBase})`, 'i');
export const EMAIL_REGEX = /^(mailto:)?[\w-.]+@(?:[\w-]+\.)+[\w-]{2,4}$/i;
export const PHONE_REGEX = /^(?=.*\d)(tel:(?:\/\/)?)?\+? ?[\d(][\d .\-()/]{2,24}$/;

export function cleanZWChars(text: string): string {
  return text.replace(/\u200B|\uFEFF/g, '');
}

/**
 * Returns a complete URL if text is a valid email address, http URL or
 * telephone number, null otherwise. The optional link href prevents protocol
 * switching between http and https.
 */
export function deduceURLfromText(text: string, linkHref?: string): string | null {
  const label = cleanZWChars(text).trim();
  let match = label.match(EMAIL_REGEX);
  if (match) {
    return match[1] ? match[0] : 'mailto:' + match[0];
  }
  match = label.match(URL_REGEX);
  if (match && match[0] === label) {
    const currentHttpProtocol = (linkHref?.match(/^http(s)?:\/\//gi) || [])[0];
    if (match[2]) {
      return match[0];
    }
    if (currentHttpProtocol) {
      return currentHttpProtocol + match[0];
    }
    return 'https://' + match[0];
  }
  match = label.match(PHONE_REGEX);
  if (match) {
    return (match[1] ? match[0] : 'tel:' + match[0]).replace(/\s+/g, '');
  }
  return null;
}

function correctLinkUrl(url: string): string {
  if (
    url &&
    !url.startsWith('tel:') &&
    !url.startsWith('mailto:') &&
    !url.includes('://') &&
    !url.startsWith('/') &&
    !url.startsWith('#') &&
    !url.startsWith('${')
  ) {
    url = 'https://' + url;
  }
  if (url && (url.startsWith('http:') || url.startsWith('https:')) && !URL.canParse(url)) {
    return '';
  }
  return url;
}

/** Deduce a link URL from user-entered text. */
export function deduceLinkUrl(text: string, linkHref?: string): string {
  text = text.trim();
  if (/^(https?:|mailto:|tel:)/.test(text)) {
    return text;
  }
  return deduceURLfromText(text, linkHref) || '';
}

/** Normalize user-entered link input: deduce, complete and validate. */
export function normalizeLinkUrlInput(text: string, linkHref?: string): string {
  return correctLinkUrl(deduceLinkUrl(text, linkHref) || text);
}
