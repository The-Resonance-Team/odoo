export interface ModuleStateRef {
  name: string;
  imported: boolean;
  state?: string;
}

export interface VersionModuleRef {
  id: number;
  imported: boolean;
  latestVersion?: string;
}

export interface ModuleVersionPlan {
  updates: { id: number; version: string }[];
  remainingIds: number[];
}

/**
 * Port of `_get_imported_module_names`
 * (addons/base_import_module/models/ir_module.py:49-52): the ordered set of
 * names of installed imported modules. `search_fetch` is caller-supplied.
 */
export function importedModuleNames(modules: Iterable<ModuleStateRef>): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const module of modules) {
    if (module.imported && module.state === 'installed' && !seen.has(module.name)) {
      seen.add(module.name);
      names.push(module.name);
    }
  }
  return names;
}

/**
 * `_get_modules_to_load_domain` (ir_module.py:54-57): imported modules are
 * not loaded as regular modules, so the domain gains
 * `('imported', '=', False)`.
 */
export function modulesToLoadDomain(domain: readonly unknown[] = []): unknown[] {
  return [...domain, ['imported', '=', false]];
}

/**
 * `_get_translations_for_webclient` (models/ir_http.py:14-22): modules are
 * split into imported and non-imported ones, each list keeping the input
 * order (duplicates included).
 */
export function splitImportedModules(
  modules: readonly string[],
  importedNames: readonly string[],
): { nonImported: string[]; imported: string[] } {
  const imported = new Set(importedNames);
  return {
    nonImported: modules.filter((module) => !imported.has(module)),
    imported: modules.filter((module) => imported.has(module)),
  };
}

/**
 * `module_uninstall` deletes imported modules instead of keeping them
 * uninstalled (ir_module.py:395-411). Odoo computes the recordset before the
 * uninstall because the `imported` column disappears with the module.
 */
export function modulesToDeleteOnUninstall(
  modules: Iterable<{ name: string; imported: boolean }>,
): string[] {
  return [...modules].filter((module) => module.imported).map((module) => module.name);
}

/**
 * Port of `_get_latest_version` (ir_module.py:89-94): imported modules that
 * have a latest version copy it to installed_version; the others are left to
 * the base compute. The compute itself and the writes are caller-supplied.
 */
export function installedVersionPlan(modules: Iterable<VersionModuleRef>): ModuleVersionPlan {
  const updates: { id: number; version: string }[] = [];
  const remainingIds: number[] = [];
  for (const module of modules) {
    if (module.imported && module.latestVersion) {
      updates.push({ id: module.id, version: module.latestVersion });
    } else {
      remainingIds.push(module.id);
    }
  }
  return { updates, remainingIds };
}
