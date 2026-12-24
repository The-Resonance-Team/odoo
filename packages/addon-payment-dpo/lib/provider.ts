// Pure parts of payment.provider overrides.
// Source: odoo-old/addons/payment_dpo/models/payment_provider.py (pinned
// 67611077d3ee). Every helper returns null when the provider is not DPO so the
// caller can fall back to the generic payment implementation.

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  DPO_API_BASE_URL,
  DPO_PROVIDER_CODE,
  DPO_REQUEST_HEADERS,
} from './const';
import { parseXml } from './xml';

/**
 * Payment method codes activated by default for a new DPO provider
 * (`_get_default_payment_method_codes`, lines 27-32). Odoo returns a set.
 */
export function getDefaultPaymentMethodCodes(providerCode: string): readonly string[] | null {
  if (providerCode !== DPO_PROVIDER_CODE) {
    return null;
  }
  return DEFAULT_PAYMENT_METHOD_CODES;
}

/**
 * DPO API base URL (`_build_request_url`, lines 36-40). DPO ignores the
 * endpoint: every request goes to the v6 base URL.
 */
export function buildRequestUrl(providerCode: string): string | null {
  if (providerCode !== DPO_PROVIDER_CODE) {
    return null;
  }
  return DPO_API_BASE_URL;
}

/** DPO request headers (`_build_request_headers`, lines 42-46). */
export function buildRequestHeaders(providerCode: string): Readonly<Record<string, string>> | null {
  if (providerCode !== DPO_PROVIDER_CODE) {
    return null;
  }
  return DPO_REQUEST_HEADERS;
}

/**
 * Parse a DPO API response body (`_parse_response_content`, lines 48-54).
 *
 * ElementTree returns `{element.tag: element.text for element in root}`: only
 * the root's direct children, with a null text for an empty element and the
 * last value winning for a repeated tag. The caller decodes the HTTP body to
 * UTF-8 first.
 */
export function parseResponseContent(
  providerCode: string,
  content: string,
): Record<string, string | null> | null {
  if (providerCode !== DPO_PROVIDER_CODE) {
    return null;
  }
  const root = parseXml(content);
  const values: Record<string, string | null> = {};
  for (const child of root.children) {
    values[child.tag] = child.text === '' ? null : child.text;
  }
  return values;
}
