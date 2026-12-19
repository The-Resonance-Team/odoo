import type { ModuleManifest } from './manifest';

export interface DependencyResolution {
  /** Known modules to install, in the caller's known-module order. */
  toInstall: string[];
  /** Dependencies found nowhere, in first-seen order. */
  notFound: string[];
}

/**
 * Port of `_get_missing_dependencies_modules` (ir_module.py:588-615).
 *
 * A dependency is unmet when it is neither installed nor shipped in the
 * archive. Known modules among the unmet ones are installed; the rest are
 * reported as not found. Odoo keeps the installable ones in a recordset and
 * the unknown ones in a set; this port returns arrays, preserving the known
 * module order for `toInstall` and first-seen order for `notFound`.
 *
 * The manifest contents are already parsed (Odoo uses `ast.literal_eval`
 * and silently skips manifests it cannot parse); the zip reading and the
 * ORM search are caller-supplied.
 */
export function resolveMissingDependencies(
  manifests: readonly ModuleManifest[],
  installedModuleNames: readonly string[],
  knownModuleNames: readonly string[],
): DependencyResolution {
  const installed = new Set(installedModuleNames);
  const modulesInZip = new Set(manifests.map((manifest) => manifest.name));
  const known = new Set(knownModuleNames);
  const toInstall = new Set<string>();
  const notFound = new Set<string>();

  for (const manifest of manifests) {
    const unmet = (manifest.depends ?? []).filter(
      (dependency) => !installed.has(dependency) && !modulesInZip.has(dependency),
    );
    for (const dependency of unmet) {
      if (known.has(dependency)) {
        toInstall.add(dependency);
      }
    }
    for (const dependency of unmet) {
      if (!toInstall.has(dependency)) {
        notFound.add(dependency);
      }
    }
  }

  return {
    toInstall: knownModuleNames.filter((name) => toInstall.has(name)),
    notFound: [...notFound],
  };
}

/**
 * Port of `_get_missing_dependencies` (ir_module.py:566-586): the English
 * description shown before importing a data module, and the unavailable
 * module names. Translated text is the caller's.
 */
export function missingDependenciesSummary(notFound: readonly string[]): {
  description: string;
  unavailableModules: string[];
} {
  let description: string;
  if (notFound.length > 0) {
    description =
      "The installation of the data module would fail as the following dependencies can't be found in the addons-path:\n";
    for (const moduleName of notFound) {
      description += `- ${moduleName}\n`;
    }
    description +=
      '\nYou may need the Enterprise version to install the data module. Please visit https://www.odoo.com/pricing-plan for more information.\n' +
      'If you need Website themes, it can be downloaded from https://github.com/odoo/design-themes.\n';
  } else {
    description =
      "Load demo data to test the industry's features with sample records. Do not load them if this is your production database.";
  }
  return { description, unavailableModules: [...notFound] };
}
