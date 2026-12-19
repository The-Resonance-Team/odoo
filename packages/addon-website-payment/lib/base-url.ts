// Base URL selection for multi-website payment flows.
// Source: Odoo 20 addons/website_payment/models/payment_provider.py:50-59
// (`get_base_url`).

import { iriToUri } from './iri';

/** Input of `resolveBaseUrl`: the request URL root, cron context and fallback. */
export interface BaseUrlInput {
  /** `request.httprequest.url_root`, null when there is no request. */
  readonly urlRoot?: string | null;
  /** Truthiness of `env.context['cron_id']`. */
  readonly isCron?: boolean;
  /** `super().get_base_url()`, supplied by the caller. */
  readonly fallbackBaseUrl: string;
}

/**
 * Resolve the base URL of a payment provider.
 *
 * Odoo `get_base_url` (payment_provider.py:50-59): the request's url root
 * wins to handle multi-website cases, except for cron jobs where a request is
 * attached but its URL may not be reachable; the converted url root is
 * returned, otherwise the super value.
 */
export function resolveBaseUrl(input: BaseUrlInput): string {
  if (input.urlRoot && !input.isCron) return iriToUri(input.urlRoot);
  return input.fallbackBaseUrl;
}
