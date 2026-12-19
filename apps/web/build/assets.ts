// Resolves the asset bundles declared in an Odoo addon manifest.
//
// Odoo builds its frontend from ordered bundle definitions: file paths,
// globs, ('include', bundle), ('remove', glob) and target directives. This
// module parses the 'assets' dict of a __manifest__.py and replays the
// directives with Odoo's semantics (odoo/addons/base/models/ir_asset.py):
// includes are expanded in place, removes drop every matching file, and the
// first copy of a file wins until it is removed.

import { createHash } from 'node:crypto';

/** One entry of a bundle: a path/glob or a directive tuple. */
export type AssetEntry =
  | string
  | { readonly include: string }
  | { readonly remove: string }
  | { readonly append: string }
  | { readonly prepend: string }
  | { readonly after: readonly [target: string, path: string] }
  | { readonly before: readonly [target: string, path: string] }
  | { readonly replace: readonly [target: string, path: string] };

type Token =
  | { readonly type: 'string'; readonly value: string }
  | { readonly type: 'punct'; readonly value: string };

/** Splits the manifest into string and punctuation tokens, skipping comments. */
function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    const triple = char.repeat(3);
    if (source.startsWith(triple, index) && (char === "'" || char === '"')) {
      // A Python docstring: skip it whole so its quotes never open a token.
      const end = source.indexOf(triple, index + 3);
      index = end < 0 ? source.length : end + 3;
    } else if (char === "'" || char === '"') {
      let value = '';
      index += 1;
      while (index < source.length && source[index] !== char) {
        if (source[index] === '\\' && index + 1 < source.length) {
          value += source[index + 1];
          index += 2;
        } else {
          value += source[index];
          index += 1;
        }
      }
      if (index >= source.length) throw new Error('unterminated string in manifest');
      index += 1;
      tokens.push({ type: 'string', value });
    } else if ('{}[]():,'.includes(char)) {
      tokens.push({ type: 'punct', value: char });
      index += 1;
    } else if (char === '#') {
      while (index < source.length && source[index] !== '\n') index += 1;
    } else {
      index += 1;
    }
  }
  return tokens;
}

function entryOf(items: readonly string[]): AssetEntry {
  const [directive, first, second] = items;
  switch (directive) {
    case 'include':
      return { include: first };
    case 'remove':
      return { remove: first };
    case 'append':
      return { append: first };
    case 'prepend':
      return { prepend: first };
    case 'after':
      return { after: [first, second] };
    case 'before':
      return { before: [first, second] };
    case 'replace':
      return { replace: [first, second] };
    default:
      throw new Error(`unsupported asset directive: ${items.join(', ')}`);
  }
}

/**
 * Parses the 'assets' dict of a manifest into bundle name -> ordered entries.
 * Other manifest keys are ignored.
 */
export function parseAssets(source: string): Map<string, AssetEntry[]> {
  const tokens = tokenize(source);
  const bundles = new Map<string, AssetEntry[]>();
  let index = 0;
  let found = false;
  for (; index < tokens.length - 2; index += 1) {
    const [key, colon, brace] = tokens.slice(index, index + 3);
    if (
      key.type === 'string' &&
      key.value === 'assets' &&
      colon.type === 'punct' &&
      colon.value === ':' &&
      brace.type === 'punct' &&
      brace.value === '{'
    ) {
      index += 3;
      found = true;
      break;
    }
  }
  if (!found) throw new Error('no assets block in the manifest');
  const take = (value: string): void => {
    const token = tokens[index];
    if (!token || token.type !== 'punct' || token.value !== value) {
      throw new Error(`expected '${value}' in the assets block`);
    }
    index += 1;
  };
  const takeString = (): string => {
    const token = tokens[index];
    if (!token || token.type !== 'string') throw new Error('expected a string in the assets block');
    index += 1;
    return token.value;
  };
  while (index < tokens.length) {
    const token = tokens[index];
    if (token.type === 'punct' && token.value === '}') break;
    const name = takeString();
    take(':');
    take('[');
    const entries: AssetEntry[] = [];
    while (index < tokens.length) {
      const next = tokens[index];
      if (next.type === 'punct' && next.value === ']') {
        index += 1;
        break;
      }
      if (next.type === 'punct' && next.value === ',') {
        index += 1;
      } else if (next.type === 'string') {
        entries.push(next.value);
        index += 1;
      } else if (next.type === 'punct' && next.value === '(') {
        index += 1;
        const items: string[] = [];
        while (index < tokens.length) {
          const item = tokens[index];
          if (item.type === 'punct' && item.value === ')') {
            index += 1;
            break;
          }
          if (item.type === 'punct' && item.value === ',') index += 1;
          else if (item.type === 'string') {
            items.push(item.value);
            index += 1;
          } else throw new Error('unexpected token in an asset directive');
        }
        entries.push(entryOf(items));
      } else {
        throw new Error('unexpected token in a bundle definition');
      }
    }
    bundles.set(name, entries);
    if (tokens[index]?.type === 'punct' && tokens[index].value === ',') index += 1;
  }
  return bundles;
}

/** Canonical asset path: Odoo splits on '/' and drops empty parts. */
export function normalizeAssetPath(path: string): string {
  return path.split('/').filter(Boolean).join('/');
}

/** Whether a path contains glob syntax (as Odoo's is_wildcard_glob). */
export function isGlob(path: string): boolean {
  return /[*?[]/.test(path);
}

/** Python's fnmatch/glob syntax (recursive **) as a JavaScript RegExp. */
export function globToRegExp(glob: string): RegExp {
  let out = '^';
  for (let index = 0; index < glob.length; index += 1) {
    const char = glob[index];
    if (char === '*') {
      if (glob[index + 1] === '*') {
        if (glob[index + 2] === '/') {
          out += '(?:.*/)?';
          index += 2;
        } else {
          out += '.*';
          index += 1;
        }
      } else out += '[^/]*';
    } else if (char === '?') out += '[^/]';
    else if (char === '[') {
      const end = glob.indexOf(']', index + 1);
      if (end < 0) out += '\\[';
      else {
        const body = glob.slice(index + 1, end);
        out += '[' + (body.startsWith('!') ? '^' + body.slice(1) : body) + ']';
        index = end;
      }
    } else out += char.replace(/[.+^$({})|\\]/g, '\\$&');
  }
  return new RegExp(out + '$');
}

/** Expands a path definition against the available asset paths, in order. */
export function expandAssetPath(definition: string, files: readonly string[]): string[] {
  const path = normalizeAssetPath(definition);
  if (!isGlob(path)) return files.includes(path) ? [path] : [];
  const regexp = globToRegExp(path);
  return files.filter((file) => regexp.test(file));
}

/** The app-relative location of a copied Odoo asset path, or null. */
export function localAssetPath(path: string): string | null {
  const normalized = normalizeAssetPath(path);
  if (normalized.startsWith('web/static/src/')) {
    return 'web/' + normalized.slice('web/static/src/'.length);
  }
  if (normalized.startsWith('web/static/lib/')) {
    return 'vendor/' + normalized.slice('web/static/lib/'.length);
  }
  return null;
}

export interface ClassifiedBundle {
  readonly modules: string[];
  readonly templates: string[];
  readonly styles: string[];
  readonly assets: string[];
  /** Short hash of the bundle's file lists, for the client's registry cache. */
  readonly hash: string;
}

/** Splits a resolved bundle into the lists the client imports. */
export function classifyBundle(files: readonly string[]): ClassifiedBundle {
  const result = {
    modules: [] as string[],
    templates: [] as string[],
    styles: [] as string[],
    assets: [] as string[],
  };
  for (const file of files) {
    const local = localAssetPath(file) ?? file;
    if (file.endsWith('.js')) result.modules.push(local);
    else if (file.endsWith('.xml')) result.templates.push(local);
    else if (file.endsWith('.scss') || file.endsWith('.css')) result.styles.push(local);
    else result.assets.push(local);
  }
  const hash = createHash('sha1')
    .update(JSON.stringify([result.modules, result.templates, result.styles, result.assets]))
    .digest('hex')
    .slice(0, 16);
  return { ...result, hash };
}
