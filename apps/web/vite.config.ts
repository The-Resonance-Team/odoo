import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { defineConfig, type Plugin } from 'vite';

const root = import.meta.dirname;

/**
 * Odoo's vendored libraries are classic scripts that define globals (luxon,
 * owl, bootstrap, ...). They cannot be imported as modules, so they are served
 * as script tags in the asset bundle order, before the ESM entry point.
 */
function classicScripts(appRoot: string): Plugin {
  const assets = JSON.parse(
    readFileSync(resolve(appRoot, 'src/generated/assets.json'), 'utf8'),
  ) as { modules: string[] };
  // odoo_module.js registers modules with the Odoo loader, which this build
  // does not use: the ESM shim of vendor/owl/index.js replaces it.
  const scripts = assets.modules.filter(
    (path) =>
      path.startsWith('vendor/') && path.endsWith('.js') && !path.endsWith('owl/odoo_module.js'),
  );
  const flat = (path: string): string => path.replace(/^vendor\//, '').replaceAll('/', '__');
  const byName = new Map(scripts.map((path) => [flat(path), path]));
  return {
    name: 'odoo-classic-scripts',
    transformIndexHtml() {
      return scripts.map((path) => ({
        tag: 'script',
        attrs: { src: `/vendor-classic/${flat(path)}` },
        injectTo: 'head' as const,
      }));
    },
    configureServer(server) {
      server.middlewares.use('/vendor-classic', (request, response, next) => {
        const name = (request.url ?? '').split('?')[0].replace(/^\//, '');
        const path = byName.get(name);
        if (!path) return next();
        response.setHeader('Content-Type', 'text/javascript');
        response.end(readFileSync(resolve(appRoot, path)));
      });
    },
    generateBundle() {
      for (const [name, path] of byName) {
        this.emitFile({
          type: 'asset',
          fileName: `vendor-classic/${name}`,
          source: readFileSync(resolve(appRoot, path)),
        });
      }
    },
  };
}

/**
 * The Odoo web client is an ESM tree that imports through the `@web/` prefix
 * and the vendored OWL bundle. Vite resolves both; everything else is native
 * ESM. The XML templates are registered at runtime by src/templates-registry.js.
 */

/**
 * Odoo's copied CSS references static assets at /web/static/src/... while this
 * checkout serves the same files under apps/web/web/. Map the legacy paths in
 * dev so fonts and images resolve to real bytes instead of the SPA fallback.
 */
function odooStaticPaths(appRoot: string): Plugin {
  return {
    name: 'odoo-static-paths',
    configureServer(server) {
      server.middlewares.use('/web/static/src', (request, response, next) => {
        const url = (request.url ?? '').split('?')[0];
        const relative = decodeURIComponent(url).replace(/^\/+/, '');
        const file = resolve(appRoot, relative);
        if (!file.startsWith(resolve(appRoot) + '/')) return next();
        try {
          const bytes = readFileSync(file);
          if (file.endsWith('.woff2')) response.setHeader('Content-Type', 'font/woff2');
          else if (file.endsWith('.woff')) response.setHeader('Content-Type', 'font/woff');
          else if (file.endsWith('.css')) response.setHeader('Content-Type', 'text/css');
          response.end(bytes);
        } catch {
          next();
        }
      });
    },
  };
}

export default defineConfig({
  root,
  publicDir: false,
  resolve: {
    alias: [
      { find: /^@web\//, replacement: resolve(root, 'web') + '/' },
      { find: '@odoo/owl', replacement: resolve(root, 'vendor/owl/index.js') },
    ],
  },
  plugins: [odooStaticPaths(resolve(root, 'web')), classicScripts(root)],
  css: {
    preprocessorOptions: {
      scss: {
        // Odoo's asset pipeline resolves Sass imports against the addon's
        // static roots; the copied tree keeps them at vendor/ and web/.
        loadPaths: [
          resolve(root, 'vendor'),
          resolve(root, 'vendor/bootstrap/scss'),
          resolve(root, 'web'),
          resolve(root, 'web/scss'),
        ],
        silenceDeprecations: [
          'import',
          'global-builtin',
          'mixed-decls',
          'color-functions',
          'slash-div',
        ],
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    target: 'es2022',
    // lightningcss rejects some of Odoo's CSS hacks; keep the CSS unminified.
    cssMinify: false,
    rolldownOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  server: {
    port: 8069,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/session': 'http://127.0.0.1:3000',
      // The boot RPC endpoints. A blanket '/web' proxy would shadow the client
      // sources the dev server serves under /web, so only these are forwarded.
      '/web/webclient/load_menus': 'http://127.0.0.1:3000',
      '/web/webclient/version_info': 'http://127.0.0.1:3000',
      '/web/webclient/translations': 'http://127.0.0.1:3000',
      '/web/action/load': 'http://127.0.0.1:3000',
      '/web/dataset/call_kw': 'http://127.0.0.1:3000',
      // <img> sources are loaded by the browser, not by the route registry.
      '/web/image': 'http://127.0.0.1:3000',
      '/web/service-worker.js': 'http://127.0.0.1:3000',
      '/web/session/authenticate': 'http://127.0.0.1:3000',
      '/web/session/logout': 'http://127.0.0.1:3000',
      '/web/session/get_session_info': 'http://127.0.0.1:3000',
    },
  },
});
