// Entry point of the web client in the monorepo build.
//
// The session must be in place before any module reads it (session.js
// snapshots it at load and deletes the global), and the OWL compatibility
// layer must run before owl2/utils captures the names it adds, so the boot is
// a sequence of dynamic imports rather than a static graph.
//
// An anonymous session shows the login form instead: the web client needs a
// user, and Odoo's login page is server-rendered, which this SPA is not.
import { installHttpBridge } from './core/network/http-bridge';
import { installRpcBridge } from './core/network/rpc-bridge';
import { sessionLanguage } from './core/session-locale';
import { loadSession } from './session-bootstrap';

await loadSession();
const session = globalThis.odoo.__session_info__ ?? {};

if (!session.authenticated) {
  const { renderLogin } = await import('./login');
  renderLogin({ session });
} else {
  await boot();
}

async function boot() {
  await import('@web/owl2/owl3_compatibility_layer');
  await import('./generated/asset-modules.web.assets_backend');
  await import('./generated/asset-styles.web.assets_backend');
  await import('./templates-registry');

  const { rpc } = await import('@web/core/network/rpc');
  installRpcBridge({ transport: rpc, fallback: true });
  installHttpBridge();

  // The bus service (websocket notifications) registers in the services
  // registry; it connects lazily when something first uses it.
  await import('./core/bus/bus-service');

  // The client loads lazy bundles by name through assets.loadBundle (Odoo
  // fetches /web/bundle/<name>); serve the generated local entries instead.
  const [{ assets }, { installAssetBridge }, { ASSET_BUNDLES }] = await Promise.all([
    import('@web/core/assets'),
    import('./core/asset-loader'),
    import('./generated/asset-bundles'),
  ]);
  installAssetBridge({ target: assets, bundles: ASSET_BUNDLES });

  // The copied menu service fetches /web/webclient/load_menus with GET, while
  // the API exposes it as POST: preload it through the route registry so the
  // service reuses this promise (odoo.loadMenusPromise) instead of its request.
  odoo.loadMenusPromise = rpc('/web/webclient/load_menus', {});

  // The API's translations response has the same (empty) hash as the request,
  // so LocalizationPlugin skips applying its lang_parameters; apply them here,
  // for the session's language (the API reads res.lang by its lang param).
  const lang = sessionLanguage(session);
  const translations = await rpc('/web/webclient/translations', { lang });
  const { localization } = await import('@web/core/l10n/localization');
  const { strftimeToLuxonFormat } = await import('@web/core/l10n/dates');
  const params = translations.lang_parameters;
  const dateFormat = strftimeToLuxonFormat(params.date_format);
  const timeFormat = strftimeToLuxonFormat(params.time_format);
  Object.assign(localization, {
    dateFormat,
    timeFormat,
    dateTimeFormat: `${dateFormat} ${timeFormat}`,
    decimalPoint: params.decimal_point,
    direction: params.direction,
    grouping: [3, 0],
    multiLang: Boolean(translations.multi_lang),
    thousandsSep: params.thousands_sep,
    weekStart: params.week_start,
    code: lang,
    locale: lang,
  });

  // The API's first app opens Odoo's "home" client action, which waits on
  // /web/webclient/version_info (not exposed by the API) and then reloads the
  // page: at the root URL that retries or reloads forever. Keep Odoo's redirect
  // for a deep link, and stay put when the URL is already the root.
  const { registry } = await import('@web/core/registry');
  registry.category('actions').add(
    'home',
    () => {
      const url = '/' + (location.search || '');
      if (location.pathname + location.search !== url) {
        location.assign(url);
      }
    },
    { force: true },
  );

  await import('@web/main');
}
