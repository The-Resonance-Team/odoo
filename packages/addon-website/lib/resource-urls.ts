// Media, CDN and client-action URLs of the Odoo 20 `website` addon
// (addons/website/models/website.py and res_config_settings.py).

import { createHash } from 'node:crypto';

import { parseUrl, urlJoin } from './urls';

/** The local image URL of a record field with a write-date cache buster (website.py:1996-2001). */
export function imageUrl(input: {
  model: string;
  id: number;
  field: string;
  size?: string | number | null;
  writeDate: string | Date | false | null;
}): string {
  const writeDate =
    input.writeDate === false
      ? 'False'
      : input.writeDate === null
        ? 'None'
        : String(input.writeDate);
  const unique = createHash('sha512').update(writeDate).digest('hex').slice(0, 7);
  const size = input.size == null ? '' : `/${input.size}`;
  return `/web/image/${input.model}/${input.id}/${input.field}${size}?unique=${unique}`;
}

/** Rewrite an URI through the CDN when one of its filters matches (website.py:2003-2013). */
export function getCdnUrl(
  uri: string,
  cdnUrl: string,
  cdnFilters: string | null | undefined,
): string {
  if (!uri) {
    return '';
  }
  for (const filter of (cdnFilters ?? '').split(/\r?\n/)) {
    if (filter && new RegExp(`^(?:${filter})`).test(uri)) {
      return urlJoin(cdnUrl, uri);
    }
  }
  return uri;
}

/** Embed URL of the Plausible dashboard, empty without a shared key (website.py:1489-1495). */
export function getPlausibleShareUrl(input: {
  server: string;
  site: string;
  sharedKey: string | false | null | undefined;
}): string {
  if (!input.sharedKey) {
    return '';
  }
  const embedUrl = `/share/${input.site}?auth=${input.sharedKey}&embed=true&theme=system`;
  return urlJoin(input.server, embedUrl);
}

/**
 * Plausible share URL parsing of the settings onchange
 * (res_config_settings.py:117-125 `_onchange_shared_key`): the auth key comes
 * from the query and the site from the last path segment. Null when the value
 * is not an http URL.
 */
export function parsePlausibleShareUrl(value: string): { sharedKey: string; site: string } | null {
  if (!value || !value.startsWith('http')) {
    return null;
  }
  try {
    const url = parseUrl(value);
    return {
      sharedKey: new URLSearchParams(url.query).get('auth') ?? '',
      site: url.path.split('/').at(-1) ?? '',
    };
  } catch {
    return null;
  }
}

/** Backend preview URL of a website path (website.py:2021-2029). */
export function getClientActionUrl(url: string, modeEdit = false, modeDebug = 0): string {
  const params = new URLSearchParams();
  params.set('path', url);
  if (modeEdit) {
    params.set('enable_editor', '1');
  }
  if (modeDebug) {
    params.set('debug', String(modeDebug));
  }
  return `/odoo/action-website.website_preview?${params.toString()}`;
}
