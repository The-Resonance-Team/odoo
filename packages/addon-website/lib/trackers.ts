// Third-party tracker blocking of the Odoo 20 `website` addon
// (addons/website/models/website.py).

import { DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS } from './blocked-domains';

/**
 * The effective blocked domain list (website.py:252-267
 * `_compute_blocked_third_party_domains`): the custom list is appended, unless
 * its first line is '#ignore_default' which replaces the defaults. Comment
 * lines are dropped.
 */
export function computeBlockedThirdPartyDomains(
  customList: string | false | null | undefined,
): string {
  if (!customList) {
    return DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS;
  }
  const lines = customList.split(/\r?\n/);
  const customDomains = lines.filter((line) => !line.startsWith('#')).join('\n');
  if (lines[0]?.startsWith('#ignore_default')) {
    return customDomains;
  }
  return `${DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS}\n${customDomains}`;
}

/** Blocked domains as a list (website.py:269-270). */
export function getBlockedThirdPartyDomainsList(blockedDomains: string): string[] {
  return blockedDomains.split('\n');
}

/** Containers whose iframes are built client-side (website.py:272-281). */
export function getBlockedIframeContainersClasses(): Set<string> {
  return new Set([
    's_map',
    's_instagram_page',
    'o_facebook_page',
    'o_background_video',
    'media_iframe_video',
  ]);
}

/** Hostname of an URL, lowercased, without user info nor port (Python urlsplit().hostname). */
export function getHostname(url: string): string | null {
  const netloc = url.split(/[?#]/)[0].split('//')[1]?.split('/')[0] ?? '';
  const withoutUser = netloc.includes('@') ? netloc.slice(netloc.lastIndexOf('@') + 1) : netloc;
  if (!withoutUser) {
    return null;
  }
  const host = withoutUser.startsWith('[') ? withoutUser : withoutUser.replace(/:\d+$/, '');
  return host.toLowerCase() || null;
}

/**
 * Whether an iframe/script src is a blocked domain (website.py:2682-2696
 * `_is_tag_domains_watchlisted`): an exact host or a subdomain of the entry,
 * with the entry's www. ignored.
 */
export function isTagDomainsWatchlisted(input: {
  tagName: string;
  src: string | null | undefined;
  blockedDomains: readonly string[];
}): boolean {
  if (input.tagName !== 'iframe' && input.tagName !== 'script') {
    return false;
  }
  const host = getHostname((input.src ?? '').toLowerCase());
  if (!host) {
    return false;
  }
  return input.blockedDomains.some((domain) => {
    const stripped = domain.startsWith('www.') ? domain.slice(4) : domain;
    return host === stripped || host.endsWith(`.${stripped}`);
  });
}

/** Whether a container class is watchlisted (website.py:2697-2699). */
export function isTagClassesWatchlisted(input: {
  className: string | null | undefined;
  blockedClasses: ReadonlySet<string>;
}): boolean {
  const classes = (input.className ?? '').split(' ');
  return classes.some((name) => input.blockedClasses.has(name));
}

/**
 * Whether third-party trackers must be neutralized in the HTML
 * (website.py:2651-2655 `_should_remove_third_party_trackers`).
 */
export function shouldRemoveThirdPartyTrackers(input: {
  cookiesBar: boolean;
  blockThirdPartyDomains: boolean;
  cookiesAllowedContext: boolean;
  hasRestrictedEditorGroup: boolean;
}): boolean {
  return (
    input.cookiesBar &&
    input.blockThirdPartyDomains &&
    !input.cookiesAllowedContext &&
    !input.hasRestrictedEditorGroup
  );
}

/**
 * Attributes of a neutralized iframe/script (website.py:2657-2680
 * `_remove_third_party_trackers`): the src is moved to data-nocookie-src and
 * replaced by about:blank, and the element is flagged for cookie approval.
 */
export function removeThirdPartyTrackers(input: {
  tagName: string;
  attributes: Record<string, string>;
  watchlist: readonly ('domains' | 'classes')[];
  blockedDomains: readonly string[];
  blockedClasses: ReadonlySet<string>;
}): Record<string, string> {
  const attributes = { ...input.attributes };
  let removeSrc = false;
  for (const watch of input.watchlist) {
    if (
      watch === 'domains' &&
      isTagDomainsWatchlisted({
        tagName: input.tagName,
        src: attributes.src,
        blockedDomains: input.blockedDomains,
      })
    ) {
      removeSrc = true;
      break;
    }
    if (
      watch === 'classes' &&
      isTagClassesWatchlisted({ className: attributes.class, blockedClasses: input.blockedClasses })
    ) {
      removeSrc = true;
      break;
    }
  }
  if (removeSrc) {
    attributes['data-need-cookies-approval'] = 'true';
    if (attributes.src) {
      attributes['data-nocookie-src'] = attributes.src;
      attributes.src = 'about:blank';
    }
  }
  return attributes;
}
