// Generates the ordered asset lists of the copied Odoo web client.
//
// Odoo builds its frontend from the asset bundles declared in each addon's
// __manifest__.py: an ordered list of files, globs, ('include', bundle) and
// ('remove', glob) entries. The UI depends on that order (SCSS variables,
// patches, service registration), so the copy must replay it.
//
// Usage: bun build/generate-assets.ts [manifest]
// Writes src/generated/assets.json.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const appRoot = join(import.meta.dirname, '..');
const repoRoot = join(appRoot, '..', '..');
const manifestPath =
  process.argv[2] ?? join(repoRoot, '..', 'odoo-old', 'addons', 'web', '__manifest__.py');
const source = readFileSync(manifestPath, 'utf8');

type Entry = string | { include: string } | { remove: string };

/** Parses the 'assets' dict of a Python manifest into ordered bundle entries. */
function parseBundles(text: string): Map<string, Entry[]> {
  const bundles = new Map<string, Entry[]>();
  const lines = text.split('\n');
  const start = lines.findIndex((line) => /['"]assets['"]\s*:/.test(line));
  if (start < 0) throw new Error('no assets block in the manifest');
  let current: Entry[] | null = null;
  for (const raw of lines.slice(start + 1)) {
    const line = raw.replace(/#.*$/, '').trim();
    const bundle = line.match(/^'([^']+)'\s*:\s*\[$/);
    if (bundle) {
      current = [];
      bundles.set(bundle[1], current);
      continue;
    }
    if (line.startsWith(']')) {
      current = null;
      if (/^\},?$/.test(line)) break;
      continue;
    }
    if (!current) continue;
    const include = line.match(/^\(\s*'include'\s*,\s*'([^']+)'\s*\),?$/);
    if (include) {
      current.push({ include: include[1] });
      continue;
    }
    const remove = line.match(/^\(\s*'remove'\s*,\s*'([^']+)'\s*\),?$/);
    if (remove) {
      current.push({ remove: remove[1] });
      continue;
    }
    const path = line.match(/^'([^']+)',?$/);
    if (path) current.push(path[1]);
  }
  return bundles;
}

/** Maps an Odoo asset path to the copied file, or null when not copied. */
function toLocal(path: string): string | null {
  if (path.startsWith('web/static/lib/')) {
    const local = join(appRoot, 'vendor', path.slice('web/static/lib/'.length));
    return existsSync(local) ? local : null;
  }
  if (path.startsWith('web/static/src/')) {
    const local = join(appRoot, 'web', path.slice('web/static/src/'.length));
    return existsSync(local) ? local : null;
  }
  return null;
}

const globToRegExp = (glob: string): RegExp => {
  let out = '^';
  for (let i = 0; i < glob.length; i += 1) {
    const ch = glob[i];
    if (ch === '*') {
      if (glob[i + 1] === '*') {
        // '**/' matches zero or more path segments, '**' any suffix.
        if (glob[i + 2] === '/') {
          out += '(?:.*/)?';
          i += 2;
        } else {
          out += '.*';
          i += 1;
        }
      } else out += '[^/]*';
    } else if (ch === '?') out += '[^/]';
    else out += ch.replace(/[.+^$()[\]{}|\\]/g, '\\$&');
  }
  return new RegExp(out + '$');
};

/** Expands one entry into local files, in order. */
function expand(entry: string, files: string[]): string[] {
  if (!/[*?]/.test(entry)) {
    const local = toLocal(entry);
    return local ? [local] : [];
  }
  const regexp = globToRegExp(entry);
  return files.filter((file) => regexp.test(file));
}

const bundles = parseBundles(source);
// Every copied file, expressed as an Odoo asset path.
const allFiles: string[] = [];
for (const sub of ['web', 'vendor']) {
  const base = join(appRoot, sub);
  const prefix = sub === 'web' ? 'web/static/src/' : 'web/static/lib/';
  const glob = new Bun.Glob('**/*');
  for (const match of glob.scanSync({ cwd: base })) allFiles.push(prefix + match);
}

function resolve(name: string, seen: Set<string> = new Set()): string[] {
  if (seen.has(name)) return [];
  seen.add(name);
  const entries = bundles.get(name);
  if (!entries) return [];
  const out: string[] = [];
  for (const entry of entries) {
    if (typeof entry === 'string') {
      out.push(...expand(entry, allFiles));
    } else if ('include' in entry) {
      out.push(...resolve(entry.include, seen));
    } else {
      const regexp = globToRegExp(entry.remove);
      for (let i = out.length - 1; i >= 0; i -= 1) if (regexp.test(out[i])) out.splice(i, 1);
    }
  }
  // Odoo's asset bundler keeps one copy of a file however many globs match it.
  return [...new Set(out)];
}

function classify(files: string[]) {
  const result = {
    modules: [] as string[],
    templates: [] as string[],
    styles: [] as string[],
    assets: [] as string[],
  };
  for (const file of files) {
    const local = relative(appRoot, toLocal(file) ?? file)
      .split('\\')
      .join('/');
    if (file.endsWith('.js')) result.modules.push(local);
    else if (file.endsWith('.xml')) result.templates.push(local);
    else if (file.endsWith('.scss') || file.endsWith('.css')) result.styles.push(local);
    else result.assets.push(local);
  }
  return result;
}

const backend = classify(resolve('web.assets_backend'));
const output = {
  // Relative to the app so regenerating on another machine gives the same file.
  source: relative(appRoot, manifestPath).split('\\').join('/'),
  bundle: 'web.assets_backend',
  ...backend,
};
const serialized = JSON.stringify(output, null, 2) + '\n';
writeFileSync(join(appRoot, 'src', 'generated', 'assets.json'), serialized);

// The derived entry files are generated here too, so the committed copies
// always match assets.json.
const header = '// Generated by build/generate-assets.ts from web.assets_backend - do not edit.\n';
// The vendored classic scripts are injected as script tags by the Vite
// plugin from assets.json, so only the ESM sources are imported here.
const esmModules = backend.modules.filter((path) => path.startsWith('web/'));
const scss = backend.styles.filter((path) => path.endsWith('.scss'));
const css = backend.styles.filter((path) => path.endsWith('.css'));
writeFileSync(
  join(appRoot, 'src', 'generated', 'asset-modules.js'),
  header + esmModules.map((path) => `import '../../${path}';\n`).join(''),
);
writeFileSync(
  join(appRoot, 'src', 'generated', 'asset-styles.js'),
  header +
    css.map((path) => `import '../../${path}';\n`).join('') +
    "import './asset-styles.scss';\n",
);
writeFileSync(
  join(appRoot, 'src', 'generated', 'asset-styles.scss'),
  '// Generated by build/generate-assets.ts - do not edit.\n' +
    scss.map((path) => `@import '../../${path.replace(/\.scss$/, '')}';\n`).join(''),
);
// The web client caches menus, translations and RPC results per registry
// hash; tying it to the asset list means a deployment with new assets starts
// from an empty cache instead of replaying stale ones.
const registryHash = createHash('sha1').update(serialized).digest('hex').slice(0, 16);
writeFileSync(
  join(appRoot, 'src', 'generated', 'registry-hash.ts'),
  `// Generated by build/generate-assets.ts - do not edit.\nexport const REGISTRY_HASH = '${registryHash}';\n`,
);
process.stdout.write(
  `web.assets_backend: ${backend.modules.length} modules, ${backend.templates.length} templates, ${backend.styles.length} styles, ${backend.assets.length} assets (registry ${registryHash})\n`,
);
