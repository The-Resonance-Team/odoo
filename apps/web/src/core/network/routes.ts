import type { ApiRoute, ApiRequest, RpcCall } from './api-client';

/** Odoo's binary controller path: /web/image/<model>/<id>/<field>[/<filename>]. */
const IMAGE_PATH = '/web/image/:model/:id/:field/:filename?';

/** The string query parameters of a call, forwarded to the API. */
function queryOf(call: RpcCall): Record<string, string> | undefined {
  const entries = Object.entries(call.params).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
  return entries.length === 0 ? undefined : Object.fromEntries(entries);
}

/**
 * The models the rewrite API's generic model surface serves
 * (apps/api/src/web/web.models.ts). A model outside this list has no route:
 * its calls stay on the legacy JSON-RPC transport during the migration.
 */
export const ROUTED_MODELS: readonly string[] = [
  'account.account',
  'account.analytic.account',
  'account.journal',
  'account.move',
  'account.move.line',
  'account.tax',
  'clearing.label',
  'crm.lead',
  'hr.department',
  'hr.employee',
  'hr.job',
  'ir.actions.act_window',
  'ir.actions.actions',
  'ir.actions.client',
  'ir.attachment',
  'ir.model',
  'ir.module.module',
  'ir.ui.menu',
  'ir.ui.view',
  'mail.alias',
  'mail.template',
  'product.category',
  'product.pricelist',
  'product.product',
  'product.template',
  'project.project',
  'project.task',
  'purchase.order',
  'purchase.order.line',
  'res.company',
  'res.currency',
  'res.groups',
  'res.lang',
  'res.partner',
  'res.partner.bank',
  'res.partner.industry',
  'res.users',
  'resource.calendar',
  'sale.order',
  'sale.order.line',
  'stock.move.line',
  'stock.picking',
  'uom.uom',
];

/**
 * Models with a write surface in the rewrite API (web.models descriptors).
 * The API still enforces per-model support; this keeps the frontend explicit.
 */
export const WRITABLE_MODELS: readonly string[] = [
  'account.move',
  'clearing.label',
  'crm.lead',
  'product.template',
  'res.company',
  'res.currency',
  'res.groups',
  'res.lang',
  'res.partner',
  'res.partner.bank',
  'res.partner.industry',
  'project.task',
  'purchase.order',
  'sale.order',
  'stock.picking',
];

/** The write methods of the generic surface (apps/api/src/web/web.orm.ts). */
export const ROUTED_WRITE_METHODS: readonly string[] = [
  'create',
  'write',
  'unlink',
  'web_unlink',
  'name_create',
  'web_save',
  'copy',
  'onchange',
  'action_archive',
  'action_unarchive',
  'toggle_active',
];

/** The read methods of the generic surface (apps/api/src/web/web.orm.ts). */
export const ROUTED_METHODS: readonly string[] = [
  'default_get',
  'name_get',
  'check_access_rights',
  'get_metadata',
  'read',
  'search',
  'search_read',
  'search_count',
  'fields_get',
  'name_search',
  'get_views',
  'web_read',
  'web_search_read',
  'web_read_group',
  'formatted_read_group',
  'formatted_read_grouping_sets',
  'read_progress_bar',
  'web_name_search',
];

/** A call the API dispatcher answers: one call_kw body with the parsed call. */
function modelCall(call: RpcCall): ApiRequest {
  return {
    path: '/web/dataset/call_kw',
    method: 'POST',
    body: { model: call.model, method: call.method, args: call.args, kwargs: call.kwargs },
  };
}

/** The generic read surface: allow-listed model, read-only method. */
function isModelRead(call: RpcCall): boolean {
  return (
    call.model !== undefined &&
    call.method !== undefined &&
    ROUTED_MODELS.includes(call.model) &&
    ROUTED_METHODS.includes(call.method)
  );
}

/** onchange: form recompute answered for every allow-listed model (res.partner handlers, safe echo elsewhere). */
function isModelOnchange(call: RpcCall): boolean {
  return (
    call.model !== undefined && call.method === 'onchange' && ROUTED_MODELS.includes(call.model)
  );
}

/** The generic write surface: write-mapped model, served write method. */
function isModelWrite(call: RpcCall): boolean {
  return (
    call.model !== undefined &&
    call.method !== undefined &&
    WRITABLE_MODELS.includes(call.model) &&
    ROUTED_WRITE_METHODS.includes(call.method)
  );
}

/**
 * The Odoo RPC calls the frontend has migrated to the rewrite's REST API.
 *
 * One route per call, added as `apps/api` exposes the endpoint. A call that
 * is not listed here is either served by the legacy JSON-RPC transport
 * (during the migration) or rejected by the bridge, never silently ignored.
 * The calls left on the legacy transport are listed in README.md.
 */
export const routes: readonly ApiRoute[] = [
  {
    // Session bootstrap (entry.js -> loadSession): GET /session.
    match: { url: '/web/session/get_session_info' },
    request: () => ({ path: '/session' }),
  },
  {
    // Login page: Odoo's db/login/password body.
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
    // Logout, fetched directly by http_service; the API answers the redirect target.
    match: { url: '/web/session/logout' },
    http: true,
    request: (call) => ({
      path: '/web/session/logout',
      method: 'POST',
      body: { redirect: call.params.redirect },
    }),
  },
  {
    // Translations, fetched directly by http_service at boot.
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
    // The home client action and the offline plugin ping the server with it.
    match: { url: '/web/webclient/version_info' },
    request: () => ({ path: '/web/webclient/version_info', method: 'POST', body: {} }),
  },
  {
    // Menu tree: the menu service fetches it with GET, entry.js preloads it with POST.
    match: { url: '/web/webclient/load_menus' },
    request: () => ({ path: '/web/webclient/load_menus', method: 'POST', body: {} }),
  },
  {
    // Image fields (avatars, company logos, attachment previews) build this
    // path for their <img> sources; a programmatic fetch of it goes to the API
    // as raw bytes, not JSON.
    match: { url: IMAGE_PATH },
    http: true,
    request: (call) => ({
      path: call.url.split('?')[0],
      query: queryOf(call),
      raw: true,
    }),
  },
  {
    // Action service: every menu click and deep link loads its action by id.
    match: { url: '/web/action/load' },
    request: (call) => ({
      path: '/web/action/load',
      method: 'POST',
      body: { action_id: call.params.action_id },
    }),
  },
  {
    // user.js group membership, cached per group; answered by the session user.
    match: { model: 'res.users', method: 'has_group' },
    request: modelCall,
  },
  {
    match: { model: 'res.users', method: 'has_groups' },
    request: modelCall,
  },
  {
    match: { model: 'res.users', method: 'context_get' },
    request: modelCall,
  },
  {
    // translation.js lists installed languages.
    match: { model: 'res.lang', method: 'get_installed' },
    request: modelCall,
  },
  {
    // The currency plugin reloads all currencies after a currency change.
    match: { model: 'res.currency', method: 'get_all_currencies' },
    request: modelCall,
  },
  {
    // ir.http.lazy_session_info: the lazy half of session_info, fetched after
    // WEB_CLIENT_READY (is_demo for the developer-tools settings widget).
    match: { model: 'ir.http', method: 'lazy_session_info' },
    request: modelCall,
  },
  {
    // ir.model helpers of the model selector and the properties field.
    match: { model: 'ir.model', method: 'display_name_for' },
    request: modelCall,
  },
  {
    match: { model: 'ir.model', method: 'get_available_models' },
    request: modelCall,
  },
  {
    // The generic model surface: read/search/search_read/search_count/
    // fields_get/name_search/get_views on the allow-listed models.
    test: isModelRead,
    request: modelCall,
  },
  {
    // The form view's onchange recompute: answered for allow-listed models.
    test: isModelOnchange,
    request: modelCall,
  },
  {
    // The generic write surface: create/write/unlink/web_unlink/name_create/web_save/copy/toggle etc.
    test: isModelWrite,
    request: modelCall,
  },
];
