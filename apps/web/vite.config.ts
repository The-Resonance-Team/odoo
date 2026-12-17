import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { defineConfig, type Plugin } from 'vite';

const root = import.meta.dirname;

/**
 * The Odoo web client is an ESM tree that imports through the `@web/` prefix
 * and the vendored OWL bundle. Vite resolves both; everything else is native
 * ESM. The XML templates are registered at runtime by src/templates-registry.js.
 */
/**
 * OWL is vendored as a classic script that defines the global owl object, so
 * it cannot be imported as a module. Serve it in dev and emit it in the build
 * from the single vendored copy.
 */
function owlClassicScript(appRoot: string): Plugin {
  const source = (): Buffer => readFileSync(resolve(appRoot, 'vendor/owl/owl.js'));
  return {
    name: 'odoo-owl-classic-script',
    configureServer(server) {
      server.middlewares.use('/vendor/owl.js', (_request, response) => {
        response.setHeader('Content-Type', 'text/javascript');
        response.end(source());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'vendor/owl.js', source: source() });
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
  plugins: [owlClassicScript(root)],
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
  },
  server: {
    port: 8069,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/session': 'http://127.0.0.1:3000',
    },
  },
});
