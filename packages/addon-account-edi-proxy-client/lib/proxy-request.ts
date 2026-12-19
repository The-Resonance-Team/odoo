// Pure ports of the request shaping and the demo guard of _make_request.
// Source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py
// (pinned 67611077d3ee)
//   payload   :100-105
//   demo guard :107-109
//
// The HTTP POST, its headers, timeout and auth object are out of scope.

import { AccountEdiProxyError, BLOCK_DEMO_MODE_MESSAGE } from './proxy-error';

/** The JSON-RPC payload `_make_request` posts (account_edi_proxy_user.py:100-105). */
export interface ProxyRequestPayload {
  readonly jsonrpc: '2.0';
  readonly method: 'call';
  readonly params: Record<string, unknown>;
  readonly id: string;
}

/**
 * The JSON-RPC 2.0 envelope (account_edi_proxy_user.py:100-105):
 * `params or {}` and a uuid4 hex request id supplied by the caller
 * (Odoo generates it with `uuid.uuid4().hex`).
 */
export function buildProxyRequestPayload(
  params: Record<string, unknown> | false | null | undefined,
  id: string,
): ProxyRequestPayload {
  return { jsonrpc: '2.0', method: 'call', params: params || {}, id };
}

/**
 * The last-barrier demo guard (account_edi_proxy_user.py:107-109): the proxy
 * is never contacted in demo mode, whatever the caller did.
 */
export function checkProxyRequestMode(ediMode: string): void {
  if (ediMode === 'demo') {
    throw new AccountEdiProxyError('block_demo_mode', BLOCK_DEMO_MODE_MESSAGE);
  }
}
