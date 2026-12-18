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
  {
    match: { url: '/web/session/authenticate' },
    request: (call) => ({
      path: '/web/session/authenticate',
      method: 'POST',
      body: {
        db: call.params.db,
        login: call.params.login,
        password: call.params.password,
      },
    }),
  },
  {
    match: { url: '/web/session/logout' },
    http: true,
    request: (call) => ({
      path: '/web/session/logout',
      method: 'POST',
      body: { redirect: call.params.redirect },
    }),
  },
  {
    match: { url: '/web/webclient/translations' },
    http: true,
    // The copied client fetches ?hash=&lang=; the API uses lang for the
    // language parameters (it has no translated term catalog yet).
    request: (call) => ({
      path: '/web/webclient/translations',
      query: typeof call.params.lang === 'string' ? { lang: call.params.lang } : undefined,
    }),
  },
  {
    match: { url: '/web/webclient/load_menus' },
    request: () => ({ path: '/web/webclient/load_menus', method: 'POST', body: {} }),
  },
  {
    match: { url: '/web/action/load' },
    request: (call) => ({
      path: '/web/action/load',
      method: 'POST',
      body: { action_id: call.params.action_id },
    }),
  },
  {
    // Every remaining model call goes to the call_kw dispatcher, which
    // answers the webclient's boot calls and fails loudly for the rest.
    test: (call) => call.model !== undefined && call.method !== undefined,
    request: (call) => ({
      path: '/web/dataset/call_kw',
      method: 'POST',
      body: { model: call.model, method: call.method, args: call.args, kwargs: call.kwargs },
    }),
  },
];
