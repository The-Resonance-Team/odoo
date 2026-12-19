import { splitext } from './python-path';
import type { ModuleManifest } from './manifest';
import { manifestVersion } from './version';

export type ModuleImportMode = 'init' | 'update';

/**
 * The import mode in `_import_module` (ir_module.py:262-271): an existing
 * module is updated unless `force` asks for a full init; a new module is
 * always initialised.
 */
export function moduleImportMode(moduleExists: boolean, force: boolean): ModuleImportMode {
  return moduleExists && !force ? 'update' : 'init';
}

/**
 * `set(depends).difference(installed_mods)` (ir_module.py:236-237).
 * Odoo uses a set; this port keeps first-seen order and drops duplicates.
 */
export function unmetDependencies(
  depends: readonly string[],
  installedModuleNames: readonly string[],
): string[] {
  const installed = new Set(installedModuleNames);
  return [...new Set(depends)].filter((dependency) => !installed.has(dependency));
}

/**
 * `unmet_dependencies.difference(known_mods.mapped("name"))`
 * (ir_module.py:240-241), in first-seen order.
 */
export function unknownDependencies(
  unmet: readonly string[],
  knownModuleNames: readonly string[],
): string[] {
  const known = new Set(knownModuleNames);
  return unmet.filter((dependency) => !known.has(dependency));
}

/** The UserError text for unknown dependencies (ir_module.py:242-243). */
export function unknownDependenciesMessage(unknown: readonly string[]): string {
  return `Unknown module dependencies:\n - ${unknown.join('\n - ')}`;
}

/** Studio customization refusal (ir_module.py:249-250). */
export const STUDIO_REQUIRED_MESSAGE = 'Studio customizations require the Odoo Studio app.';

/**
 * `assert terp.get('installable', True), "Module not installable"`
 * (ir_module.py:272) when a new module is created.
 */
export function checkNewModuleInstallable(manifest: ModuleManifest): void {
  if (manifest.installable === false) {
    throw new Error('Module not installable');
  }
}

/**
 * The manifest keys loaded by `_import_module`: data and init_xml, plus demo
 * data on request (ir_module.py:277-279). `update_xml` is deliberately absent
 * here even though the zip extraction includes it.
 */
export function kindOfFiles(withDemo = false): string[] {
  const kinds = ['data', 'init_xml'];
  if (withDemo) {
    kinds.push('demo');
  }
  return kinds;
}

export interface DataFileEntry {
  kind: string;
  filename: string;
}

/** The (kind, filename) pairs `_import_module` iterates (ir_module.py:277-283). */
export function dataFileLoadEntries(manifest: ModuleManifest, withDemo = false): DataFileEntry[] {
  const entries: DataFileEntry[] = [];
  for (const kind of kindOfFiles(withDemo)) {
    const filenames = manifest[kind];
    if (!Array.isArray(filenames)) {
      continue;
    }
    for (const filename of filenames) {
      entries.push({ kind, filename: String(filename) });
    }
  }
  return entries;
}

/**
 * CSV files in `init_xml` are loaded with `noupdate` (ir_module.py:284-286):
 * `noupdate = ext == '.csv' and kind == 'init_xml'`.
 */
export function fileNoupdate(kind: string, filename: string): boolean {
  return splitext(filename)[1].toLowerCase() === '.csv' && kind === 'init_xml';
}

export interface ModuleImportValueOptions {
  series: string;
  dataModule?: boolean;
  withDemo?: boolean;
}

export interface ModuleImportValues {
  latestVersion: string;
  moduleType?: 'industries';
  demo?: boolean;
}

/**
 * The module values `_import_module` writes or creates
 * (ir_module.py:226-235): the normalized latest version, the industries type
 * for an app-store data module, and the demo flag.
 */
export function moduleImportValues(
  manifest: ModuleManifest,
  options: ModuleImportValueOptions,
): ModuleImportValues {
  return {
    latestVersion: manifestVersion(manifest.version, options.series),
    ...(options.dataModule ? { moduleType: 'industries' as const } : {}),
    ...(options.withDemo ? { demo: true } : {}),
  };
}

/**
 * The icon path of an imported module (ir_module.py:228-230): the manifest
 * `icon`, or `static/description/icon.png`. Existence checking is the
 * caller's (Odoo keeps the default icon on OSError).
 */
export function moduleIconPath(moduleName: string, icon?: string): string {
  return icon || `${moduleName}/static/description/icon.png`;
}

/** Odoo stores the icon URL with a leading slash (ir_module.py:231). */
export function moduleIconUrl(moduleName: string, icon?: string): string {
  return `/${moduleIconPath(moduleName, icon)}`;
}
