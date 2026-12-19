// URL query parameter extraction.
// Source: Odoo 20 addons/payment/utils.py:97-113
// (`extract_url_params`).

/**
 * Extract the decoded query parameters from a URL.
 *
 * Odoo `extract_url_params` (utils.py:97-113) runs `urlparse(url).query`
 * through `parse_qsl` and turns the pairs into a dict, so a repeated key
 * keeps its last value. Python's `parse_qsl` drops blank values by default
 * (`keep_blank_values=False`); the port does the same. The URL may be
 * relative: only the query string is read.
 */
export function extractUrlParams(url: string): Record<string, string> {
  const withoutFragment = url.split('#')[0] ?? '';
  const queryIndex = withoutFragment.indexOf('?');
  const query = queryIndex === -1 ? '' : withoutFragment.slice(queryIndex + 1);
  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(query)) {
    if (value === '') continue;
    params[key] = value;
  }
  return params;
}
