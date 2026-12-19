// Generic Schema.org JSON-LD values used by the event pages.
// Source: odoo-old/addons/website/models/mixins.py (pinned 67611077d3ee)
//   _build_collectionpage_jsonld_vals :379-407
//   _build_postaladdress_jsonld_vals  :428-447
//   _to_iso_datetime                 :449-462
// The website and ir.http resolves (base URL, localized path, record URL) are
// inputs here.

import { urlJoin } from './urls';

/**
 * `_to_iso_datetime` (mixins.py:449-462): a datetime as an ISO 8601 string with
 * seconds precision in UTC, a calendar date as-is, null for an empty value.
 * The repo convention types a calendar date as 'YYYY-MM-DD'.
 */
export function toIsoDatetime(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  return value.toISOString().slice(0, 19) + '+00:00';
}

export interface PostalAddressInput {
  readonly street: string | null;
  readonly street2: string | null;
  readonly city: string | null;
  readonly zip: string | null;
  readonly stateCode: string | null;
  readonly countryCode: string | null;
}

/**
 * `_build_postaladdress_jsonld_vals` (mixins.py:428-447): the partner address
 * as a PostalAddress, empty fields dropped, or an empty object.
 */
export function buildPostalAddressJsonldVals(address: PostalAddressInput): Record<string, unknown> {
  const street = [address.street, address.street2].filter(Boolean).join(', ');
  const entries: [string, string | null][] = [
    ['streetAddress', street],
    ['addressLocality', address.city],
    ['postalCode', address.zip],
    ['addressRegion', address.stateCode],
    ['addressCountry', address.countryCode],
  ];
  const filled = entries.filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (filled.length === 0) return {};
  return { '@type': 'PostalAddress', ...Object.fromEntries(filled) };
}

export interface CollectionItem {
  readonly url: string;
  readonly name: string;
}

export interface CollectionpageInput {
  readonly name: string;
  readonly baseUrl: string;
  /** `ir.http._url_for(path)` of the collection page path. */
  readonly localizedPath: string;
  readonly items: readonly CollectionItem[];
}

/**
 * `_build_collectionpage_jsonld_vals` (mixins.py:379-407) without the
 * embedded-record option: a CollectionPage wrapping the flat ItemList of the
 * records' localized URLs and names.
 */
export function buildCollectionpageJsonldVals(input: CollectionpageInput): Record<string, unknown> {
  return {
    '@type': 'CollectionPage',
    name: input.name,
    url: urlJoin(input.baseUrl, input.localizedPath),
    publisher: { '@id': input.baseUrl + '/#organization' },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: input.items.length,
      itemListElement: input.items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: item.url,
        name: item.name,
      })),
    },
  };
}
