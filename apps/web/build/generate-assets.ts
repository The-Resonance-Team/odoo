// Generates the ordered asset lists of the copied Odoo web client.
//
// Odoo builds its frontend from the asset bundles declared in each addon's
// __manifest__.py: an ordered list of files, globs, ('include', bundle),
// ('remove', glob) and target directives. The UI depends on that order (SCSS
// variables, patches, service registration), so the copy must replay it.
//
// Every bundle of the manifest is resolved, classified and written to
// src/generated/assets.json, with one entry file per bundle and a registry
// mapping bundle names to them (see build/emit-assets.ts). assets.json keeps
// web.assets_backend at the top level as well, because the Vite plugin and the
// template registry read it from there.
//
// Usage: bun build/generate-assets.ts [manifest]

import { readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { classifyBundle, normalizeAssetPath, parseAssets } from './assets';
import { resolveBundles } from './resolve-assets';
import { emitAssets } from './emit-assets';

const BOOT_BUNDLE = 'web.assets_backend';

// Odoo only ever resolves these extensions in an asset bundle
// (odoo/tools/constants.py ASSET_EXTENSIONS).
const ASSET_EXTENSIONS = new Set(['js', 'css', 'scss', 'sass', 'less', 'xml', 'woff', 'woff2']);

const appRoot = join(import.meta.dirname, '..');
const repoRoot = join(appRoot, '..', '..');
const manifestPath =
  process.argv[2] ?? join(repoRoot, '..', 'odoo-old', 'addons', 'web', '__manifest__.py');
const source = readFileSync(manifestPath, 'utf8');

// The manifest path as Odoo names it (addons/web/__manifest__.py): relative
// and stable wherever the Odoo checkout lives, so regenerating on another
// machine gives the same assets.json.
function sourceLabel(path: string): string {
  const marker = `${sep}addons${sep}`;
  const index = path.lastIndexOf(marker);
  if (index >= 0)
    return (
      'addons/' +
      path
        .slice(index + marker.length)
        .split(sep)
        .join('/')
    );
  return relative(appRoot, path).split(sep).join('/');
}

// Every copied file, expressed as the Odoo asset path it came from, sorted so
// glob expansion is deterministic (Python's glob returns sorted paths).
const files: string[] = [];
for (const sub of ['web', 'vendor']) {
  const base = join(appRoot, sub);
  const prefix = sub === 'web' ? 'web/static/src/' : 'web/static/lib/';
  for (const match of new Bun.Glob('**/*').scanSync({ cwd: base })) {
    const path = prefix + normalizeAssetPath(match);
    if (ASSET_EXTENSIONS.has(path.split('.').pop() ?? '')) files.push(path);
  }
}
files.sort();

const manifestBundles = parseAssets(source);
const resolved = resolveBundles(manifestBundles, files);
const bundles = new Map(
  [...resolved].map(([name, paths]) => [name, classifyBundle(paths)] as const),
);

// A bundle is loadable as a whole unless it is a private fragment (Odoo
// prefixes those with an underscore: web._assets_core) or a test bundle.
// Fragments are never compiled alone; they are replayed through the bundles
// that include them.
function isLoadable(name: string): boolean {
  const parts = name.split('.');
  return (
    !parts.some((part) => part.startsWith('_')) && !parts.some((part) => part.includes('test'))
  );
}

const summary = emitAssets({
  appRoot,
  source: sourceLabel(manifestPath),
  bootBundle: BOOT_BUNDLE,
  bundles,
  entryBundles: new Set([...bundles.keys()].filter(isLoadable)),
});

for (const [bundle, kinds] of summary) {
  const counts = bundles.get(bundle);
  if (!counts) continue;
  process.stdout.write(
    `${bundle}: ${counts.modules.length} modules, ${counts.templates.length} templates, ` +
      `${counts.styles.length} styles, ${counts.assets.length} assets ` +
      `(registry ${counts.hash}; entries ${kinds.join(', ') || 'none'})\n`,
  );
}
