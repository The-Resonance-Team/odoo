// Pure port of the proxy-user neutralization decision.
// Source: odoo-old/addons/account_edi_proxy_client/data/neutralize.sql
//
// UPDATE account_edi_proxy_client_user
// SET edi_mode = CASE
//   WHEN proxy_type IN ('l10n_it_edi', 'peppol', 'nemhandel', 'pdp') THEN 'demo'
//   ELSE 'test' END
// WHERE proxy_type NOT IN ('l10n_my_edi', 'l10n_gr_edi');

/** Proxy types the script switches to demo mode. */
export const DEMO_NEUTRALIZED_PROXY_TYPES = ['l10n_it_edi', 'peppol', 'nemhandel', 'pdp'] as const;

/** Proxy types the script leaves alone; their own modules archive them. */
export const UNTOUCHED_NEUTRALIZED_PROXY_TYPES = ['l10n_my_edi', 'l10n_gr_edi'] as const;

export type NeutralizedEdiMode = 'demo' | 'test';

/**
 * The neutralize.sql CASE, per proxy type: 'demo' for the listed proxies,
 * 'test' for every other type, and null when the WHERE clause excludes the
 * row (l10n_my_edi and l10n_gr_edi are neutralized by their own modules).
 */
export function neutralizeEdiMode(proxyType: string): NeutralizedEdiMode | null {
  if ((UNTOUCHED_NEUTRALIZED_PROXY_TYPES as readonly string[]).includes(proxyType)) {
    return null;
  }
  return (DEMO_NEUTRALIZED_PROXY_TYPES as readonly string[]).includes(proxyType) ? 'demo' : 'test';
}
