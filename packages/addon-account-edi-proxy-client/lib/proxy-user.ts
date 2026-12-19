// Pure ports of the base proxy-user helpers and selections.
// Source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py
// (pinned 67611077d3ee)
//   DEFAULT_TIMEOUT        :15
//   edi_mode selection     :58-65
//   _get_proxy_urls        :73-75
//   _get_server_url        :77-82
//   _get_proxy_users       :84-87
//   _get_proxy_identification :89-95
//
// Fields, constraints and the company one2many are storage; the proxy_type
// selection is empty at this pin and extended by other addons.

/** DEFAULT_TIMEOUT (account_edi_proxy_user.py:15), the HTTP timeout in seconds. */
export const DEFAULT_PROXY_TIMEOUT_SECONDS = 30;

/** edi_mode selection (account_edi_proxy_user.py:58-65). */
export const EDI_MODES = [
  { value: 'prod', label: 'Production mode' },
  { value: 'test', label: 'Test mode' },
  { value: 'demo', label: 'Demo mode' },
] as const;

export type EdiMode = (typeof EDI_MODES)[number]['value'];

/** proxy_type -> edi_mode -> server url, as extended modules return it. */
export type ProxyUrls = Readonly<Record<string, Readonly<Record<string, string>>>>;

export interface ProxyUserLike {
  readonly proxyType: string;
  readonly ediMode: string;
}

/**
 * _get_proxy_urls (account_edi_proxy_user.py:73-75): the base returns no url;
 * each proxy implementation overrides it.
 */
export function getProxyUrls(): ProxyUrls {
  return {};
}

/**
 * _get_server_url (account_edi_proxy_user.py:77-82): an explicit proxy type
 * or edi mode wins over the user's, then the url is looked up. Odoo lets the
 * KeyError traceback stand; this throws on the missing key.
 */
export function getServerUrl(
  proxyUrls: ProxyUrls,
  user: ProxyUserLike,
  proxyType?: string | null,
  ediMode?: string | null,
): string {
  const type = proxyType || user.proxyType;
  const mode = ediMode || user.ediMode;
  const urlsByMode = proxyUrls[type];
  if (urlsByMode === undefined) throw new Error('KeyError: ' + type);
  const url = urlsByMode[mode];
  if (url === undefined) throw new Error('KeyError: ' + mode);
  return url;
}

/**
 * _get_proxy_users (account_edi_proxy_user.py:84-87): the company's proxy
 * users of one proxy type, in their original order.
 */
export function filterProxyUsers<T extends { readonly proxyType: string }>(
  users: readonly T[],
  proxyType: string,
): T[] {
  return users.filter((user) => user.proxyType === proxyType);
}

/**
 * _get_proxy_identification (account_edi_proxy_user.py:89-95): the base hook
 * identifies nobody (False); proxy implementations override it with the
 * company field, raising a UserError when it is empty.
 */
export function getProxyIdentification(): false {
  return false;
}
