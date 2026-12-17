import type { ApiRoute } from './api-client';

/**
 * The Odoo RPC calls the frontend has migrated to the rewrite's REST API.
 *
 * One route per call, added as `apps/api` exposes the endpoint. A call that
 * is not listed here is either served by the legacy JSON-RPC transport
 * (during the migration) or rejected by the bridge, never silently ignored.
 */
export const routes: readonly ApiRoute[] = [
  {
    match: { url: '/web/session/get_session_info' },
    request: () => ({ path: '/session' }),
  },
];
