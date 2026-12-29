// Pure port of the URL helpers.
// Source: odoo-old/addons/html_editor/static/src/utils/url.js
// (commit 67611077d3ee). window.location and the session database name stay
// with the caller, passed as origin and a domain regex.

/**
 * Rebuild the URL with https and only its hostname and path when the
 * hostname is in the list; false otherwise.
 */
export function checkURL(url: string, hostnameList: readonly string[]): string | false {
  if (url) {
    let potentialURL: URL;
    try {
      potentialURL = new URL(url);
    } catch {
      return false;
    }
    if (hostnameList.includes(potentialURL.hostname)) {
      return `https://${potentialURL.hostname}${potentialURL.pathname}`;
    }
  }
  return false;
}

export function isImageUrl(url: string): boolean {
  const urlFileExtension = url.split('.').pop() ?? '';
  return ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(urlFileExtension.toLowerCase());
}

/**
 * True when the URL is absolute and points at the current origin or at an
 * Odoo instance domain (stripped to a relative URL when saved as a link).
 */
export function isAbsoluteURLInCurrentDomain(
  url: string,
  origin: string,
  odooDomainRegex: RegExp | null = null,
): boolean {
  let hasProtocol: boolean;
  try {
    hasProtocol = !!new URL(url).protocol;
  } catch {
    hasProtocol = false;
  }
  if (!hasProtocol) {
    return false;
  }
  const urlObject = new URL(url, origin);
  return urlObject.origin === origin || !!odooDomainRegex?.test(urlObject.origin);
}
