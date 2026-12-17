// Routes the web client's RPC transport through the new API client.
//
// rpc.js exposes its transport as `rpc._rpc` exactly so it can be replaced
// (Odoo does the same in its own tests). The bridge keeps the copied source
// untouched: every call is parsed and dispatched by the ApiClient, and an
// unmapped call either falls back to Odoo's JSON-RPC (migration mode) or
// fails with the parsed call.
import { ApiClient, UnmappedRpcError } from './api-client';
import { routes } from './routes';

export type LegacyRpc = (
  url: string,
  params?: Record<string, unknown>,
  settings?: Record<string, unknown>,
) => Promise<unknown>;

/** The rpc object of @web/core/network/rpc, structurally. */
export interface RpcTransport {
  _rpc: LegacyRpc;
}

export interface RpcBridgeOptions {
  /** The web client's rpc object. */
  readonly transport: RpcTransport;
  readonly client?: ApiClient;
  /** During the migration an unmapped call falls back to Odoo's JSON-RPC. */
  readonly fallback?: boolean;
}

/**
 * Installs the bridge and returns a function restoring the previous
 * transport (used by tests).
 */
export function installRpcBridge(options: RpcBridgeOptions): () => void {
  const { transport } = options;
  const legacy = transport._rpc.bind(transport) as LegacyRpc;
  const client = options.client ?? new ApiClient({ routes });
  transport._rpc = async (url, params = {}, settings = {}) => {
    try {
      return await client.rpc(url, params);
    } catch (error) {
      if (options.fallback && error instanceof UnmappedRpcError) {
        return legacy(url, params, settings);
      }
      throw error;
    }
  };
  return () => {
    transport._rpc = legacy;
  };
}
