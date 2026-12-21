// URL helpers and Stripe routes.
// Source: Odoo 20 addons/payment_stripe/controllers/main.py:24-25 and the
// `url_join`/`url_encode` uses in models/payment_provider.py and
// models/payment_transaction.py.

/** The route Stripe redirects the customer to after payment. main.py:24. */
export const STRIPE_RETURN_URL = '/payment/stripe/return';

/** The route Stripe sends webhook notifications to. main.py:25. */
export const STRIPE_WEBHOOK_URL = '/payment/stripe/webhook';

/** The route serving Stripe's Apple Pay domain association file. main.py:26. */
export const STRIPE_APPLE_PAY_DOMAIN_ASSOCIATION_URL =
  '/.well-known/apple-developer-merchantid-domain-association';

/** The route Stripe redirects the user to after Connect onboarding. onboarding.py:8. */
export const STRIPE_ONBOARDING_RETURN_URL = '/payment/stripe/onboarding/return';

/** The route Stripe redirects the user to when an onboarding link expired. onboarding.py:9. */
export const STRIPE_ONBOARDING_REFRESH_URL = '/payment/stripe/onboarding/refresh';

/**
 * Join a base URL and a path the way Odoo's `url_join` does for the values used here.
 *
 * Odoo uses `odoo.tools.urls.urljoin`: an absolute path replaces the base path, a relative
 * path is appended. The base is assumed to be an origin plus optional trailing path
 * (`get_base_url()` or `PROXY_URL`), never a file-like URL.
 */
export function joinUrl(base: string, path: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path)) return path;
  if (path.startsWith('/')) {
    const origin = /^([a-z][a-z0-9+.-]*:\/\/[^/]+)/i.exec(base);
    return (origin ? origin[1] : base.replace(/\/+$/, '')) + path;
  }
  return `${base.replace(/\/+$/, '')}/${path}`;
}

/** Percent-encode one value like Werkzeug's `url_quote_plus` (quote_plus, safe=''). */
function encodeComponent(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * Encode query parameters like Werkzeug's `url_encode`: key=value pairs joined by `&`,
 * spaces as `+`, in the iteration order of the given object.
 */
export function encodeUrlParams(params: Readonly<Record<string, string | number>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${encodeComponent(key)}=${encodeComponent(String(value))}`)
    .join('&');
}
