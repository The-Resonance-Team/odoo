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
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    target: 'es2022',
  },
  server: {
    port: 8069,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});
