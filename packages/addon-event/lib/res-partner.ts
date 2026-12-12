// Pure ports of the event res.partner Google Maps static image helpers.
// Source: odoo-old/addons/event/models/res_partner.py (pinned 67611077d3ee)
//   _compute_static_map_url :27-30
//   _google_map_signed_img  :63-87
// The config parameters, the HTTP session and the action stay in the caller.

import { createHmac } from 'node:crypto';

import { urlsafeB64Decode, urlsafeB64Encode } from './base64';

/** Python urllib.parse.quote_plus, which werkzeug's url_encode uses. */
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function urlEncode(params: Record<string, string | number>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(String(value))}`)
    .join('&');
}

export interface MapLocation {
  readonly street: string | null;
  readonly city: string | null;
  readonly zip: string | null;
  readonly countryDisplayName: string | null;
}

export interface GoogleMapSignedImgInput extends MapLocation {
  readonly apiKey: string | null;
  readonly apiSecret: string | null;
  readonly zoom?: number;
  readonly width?: number;
  readonly height?: number;
}

/**
 * `_google_map_signed_img` (res_partner.py:63-87): a signed Google static map
 * URL for the partner address, or null without credentials or with an invalid
 * base64 secret. Odoo's False address parts are empty strings here.
 */
export function googleMapSignedImg(input: GoogleMapSignedImgInput): string | null {
  if (!input.apiKey || !input.apiSecret) {
    return null;
  }
  const location = `${input.street ?? ''}, ${input.city ?? ''} ${input.zip ?? ''}, ${input.countryDisplayName ?? ''}`;
  const params: Record<string, string | number> = {
    center: location,
    markers: `size:mid|${location}`,
    size: `${input.width ?? 298}x${input.height ?? 298}`,
    zoom: input.zoom ?? 13,
    sensor: 'false',
    key: input.apiKey,
  };
  const unsignedPath = '/maps/api/staticmap?' + urlEncode(params);
  const secretBytes = urlsafeB64Decode(input.apiSecret + '====');
  if (!secretBytes) {
    return null;
  }
  const signature = createHmac('sha1', secretBytes).update(unsignedPath).digest();
  params.signature = urlsafeB64Encode(signature);
  return 'https://maps.googleapis.com/maps/api/staticmap?' + urlEncode(params);
}

export interface StaticMapUrlInput extends MapLocation {
  readonly apiKey: string | null;
  readonly apiSecret: string | null;
}

/**
 * `_compute_static_map_url` (res_partner.py:27-30): the signed image for the
 * address, zoom 13, 598 by 200 pixels.
 */
export function computeStaticMapUrl(input: StaticMapUrlInput): string | null {
  return googleMapSignedImg({ ...input, zoom: 13, width: 598, height: 200 });
}
