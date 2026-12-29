// Pure port of link.tracker._compute_redirected_url
// (addons/link_tracker/models/link_tracker.py:114-146).
// The tracker record, its field metadata and the config parameter stay in the
// caller; this function decides the redirect URL from plain values.

import { TRACKING_FIELDS } from '@odoo/addon-utm';

import { encodeQuery, parseQuery, setQueryParam, splitUrl, unparseUrl } from './url';

/** A resolved tracker field value, as the ORM would hand it over. */
export type TrackingValue =
  | string
  | { readonly name: string }
  | { readonly model: string; readonly id: number }
  | false
  | null
  | undefined;

export interface TrackingFieldValue {
  /** Odoo field type on the tracker: 'many2one', 'reference', 'char', ... */
  readonly fieldType: string;
  readonly value: TrackingValue;
}

export interface RedirectedUrlInput {
  readonly url: string;
  readonly baseUrl: string;
  /** ir.config_parameter `link_tracker.no_external_tracking`. */
  readonly noExternalTracking: boolean;
  /** Tracker values keyed by tracking field name (`campaign_id`, ...). */
  readonly trackingValues?: Readonly<Record<string, TrackingFieldValue>>;
}

/**
 * The attribute Odoo puts in the query (link_tracker.py:137-143): a many2one
 * contributes its name, a reference `model,id`, anything else its string.
 */
function trackingAttribute(input: TrackingFieldValue): string | false {
  const { fieldType, value } = input;
  if (!value) return false;
  if (fieldType === 'many2one' && typeof value === 'object' && 'name' in value) {
    return value.name;
  }
  if (fieldType === 'reference' && typeof value === 'object' && 'model' in value) {
    return `${value.model},${value.id}`;
  }
  return typeof value === 'string' ? value : false;
}

/**
 * `_compute_redirected_url` (link_tracker.py:114-146): by default the UTM
 * values become GET parameters of the target URL. With
 * `no_external_tracking`, they are only added when the target has no host or
 * points at the base URL's host. Existing query values are kept, a tracking
 * key replaces all its values, and `...` is percent-encoded to satisfy nginx.
 */
export function computeRedirectedUrl(input: RedirectedUrlInput): string {
  const parsed = splitUrl(input.url);
  const baseDomain = splitUrl(input.baseUrl).netloc;
  if (input.noExternalTracking && parsed.netloc && parsed.netloc !== baseDomain) {
    return unparseUrl(parsed);
  }

  let query = parseQuery(parsed.query);
  for (const field of TRACKING_FIELDS) {
    const entry = input.trackingValues?.[field.fieldName];
    if (!entry) continue;
    const attribute = trackingAttribute(entry);
    if (attribute) query = setQueryParam(query, field.urlParameter, attribute);
  }
  const encoded = encodeQuery(query).replaceAll('...', '%2E%2E%2E');
  return unparseUrl({ ...parsed, query: encoded });
}
