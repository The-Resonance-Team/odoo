// Replays the directives of an Odoo asset bundle.
//
// Mirrors odoo/addons/base/models/ir_asset.py: an AssetPaths list shared by
// the whole resolution (includes append into it, removes drop from it) where
// the first copy of a path wins until a remove frees it, and target
// directives insert next to the file they name.

import { expandAssetPath } from './assets';

import type { AssetEntry } from './assets';

/** Odoo's AssetPaths: an ordered list with first-copy-wins dedupe. */
class AssetList {
  readonly list: string[] = [];
  private readonly memo = new Set<string>();

  append(paths: readonly string[]): void {
    for (const path of paths) {
      if (this.memo.has(path)) continue;
      this.list.push(path);
      this.memo.add(path);
    }
  }

  insert(paths: readonly string[], index: number): void {
    const added = paths.filter((path) => !this.memo.has(path));
    for (const path of added) this.memo.add(path);
    this.list.splice(index, 0, ...added);
  }

  indexOf(path: string): number {
    return this.list.indexOf(path);
  }

  remove(paths: readonly string[]): void {
    const removed = new Set(paths);
    if (removed.size === 0) return;
    for (let index = this.list.length - 1; index >= 0; index -= 1) {
      if (removed.has(this.list[index])) {
        this.memo.delete(this.list[index]);
        this.list.splice(index, 1);
      }
    }
  }
}

function fillBundle(
  name: string,
  bundles: ReadonlyMap<string, readonly AssetEntry[]>,
  files: readonly string[],
  list: AssetList,
  seen: readonly string[],
): void {
  if (seen.includes(name)) {
    throw new Error(`circular asset bundle declaration: ${[...seen, name].join(' > ')}`);
  }
  for (const entry of bundles.get(name) ?? []) {
    if (typeof entry === 'string') {
      list.append(expandAssetPath(entry, files));
    } else if ('include' in entry) {
      fillBundle(entry.include, bundles, files, list, [...seen, name]);
    } else if ('remove' in entry) {
      list.remove(expandAssetPath(entry.remove, files));
    } else if ('append' in entry) {
      list.append(expandAssetPath(entry.append, files));
    } else if ('prepend' in entry) {
      list.insert(expandAssetPath(entry.prepend, files), 0);
    } else if ('after' in entry) {
      const target = expandAssetPath(entry.after[0], files)[0];
      const index = target === undefined ? -1 : list.indexOf(target);
      if (index >= 0) list.insert(expandAssetPath(entry.after[1], files), index + 1);
    } else if ('before' in entry) {
      const target = expandAssetPath(entry.before[0], files)[0];
      const index = target === undefined ? -1 : list.indexOf(target);
      if (index >= 0) list.insert(expandAssetPath(entry.before[1], files), index);
    } else {
      const target = expandAssetPath(entry.replace[0], files)[0];
      const index = target === undefined ? -1 : list.indexOf(target);
      if (index >= 0) {
        list.insert(expandAssetPath(entry.replace[1], files), index);
        list.remove([target]);
      }
    }
  }
}

/** Resolves one bundle (expanding includes and directives) to asset paths. */
export function resolveBundle(
  name: string,
  bundles: ReadonlyMap<string, readonly AssetEntry[]>,
  files: readonly string[],
): string[] {
  const list = new AssetList();
  fillBundle(name, bundles, files, list, []);
  return list.list;
}

/** Resolves every bundle of the manifest, in manifest order. */
export function resolveBundles(
  bundles: ReadonlyMap<string, readonly AssetEntry[]>,
  files: readonly string[],
): Map<string, string[]> {
  const resolved = new Map<string, string[]>();
  for (const name of bundles.keys()) resolved.set(name, resolveBundle(name, bundles, files));
  return resolved;
}
