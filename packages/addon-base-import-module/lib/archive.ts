import { UserError } from './errors';
import {
  archiveModuleName,
  findManifestEntries,
  importableDataFiles,
  manifestDependencies,
  type ModuleManifest,
} from './manifest';
import { topologicalSort } from './topological-sort';

/** 100 MiB per archive entry (ir_module.py:47 and 333-335). */
export const MAX_FILE_SIZE = 100 * 1024 * 1024;

export interface ArchiveEntry {
  filename: string;
  fileSize: number;
}

export interface ArchiveImportPlan {
  /** Manifest files, sorted by module name; Odoo extracts them first. */
  manifestFiles: string[];
  /** `module -> ['module/file.xml', ...]` of loadable data files. */
  dataFiles: Map<string, string[]>;
  /** `module -> dependencies` for the topological order. */
  dependencies: Map<string, string[]>;
  /** Modules in import order (dependencies first). */
  importOrder: string[];
  /** Modules whose manifest did not parse; Odoo refuses the import. */
  missingManifestModules: string[];
  /** Non-manifest entries Odoo extracts (data, static and i18n .po files). */
  extractionEntries: string[];
  /** Everything extracted, manifest files first. */
  filesToExtract: string[];
}

/**
 * Odoo rejects an archive entry larger than MAX_FILE_SIZE with
 * "File '%s' exceed maximum allowed file size" (ir_module.py:333-335 and
 * 597-600). It raises on the first oversized entry, in archive order.
 */
export function checkArchiveFileSizes(
  entries: Iterable<ArchiveEntry>,
  maxFileSize = MAX_FILE_SIZE,
): void {
  for (const entry of entries) {
    if (entry.fileSize > maxFileSize) {
      throw new UserError(`File '${entry.filename}' exceed maximum allowed file size`);
    }
  }
}

/**
 * The data files of every manifest, keyed by module and prefixed with the
 * module name, as `_import_zipfile` builds `module_data_files`
 * (ir_module.py:344-353).
 */
export function moduleDataFiles(
  manifests: Iterable<ModuleManifest>,
  withDemo = false,
): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const manifest of manifests) {
    result.set(
      manifest.name,
      importableDataFiles(manifest, withDemo).map((filename) => `${manifest.name}/${filename}`),
    );
  }
  return result;
}

/** `dependencies[mod_name] = terp.get('depends', [])` (ir_module.py:360). */
export function moduleDependencies(manifests: Iterable<ModuleManifest>): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const manifest of manifests) {
    result.set(manifest.name, manifestDependencies(manifest));
  }
  return result;
}

/**
 * Module folders that have no usable manifest: `dirs.difference(sorted_dirs)`
 * (ir_module.py:363-371). Odoo joins a Python set, so the order is arbitrary;
 * this port sorts the names for deterministic messages.
 */
export function modulesWithoutManifest(
  moduleDirectories: Iterable<string>,
  importOrder: readonly string[],
): string[] {
  const ordered = new Set(importOrder);
  return [...new Set(moduleDirectories)].filter((name) => !ordered.has(name)).sort();
}

/** The message raised when a module folder has no usable manifest (ir_module.py:366-371). */
export function missingManifestMessage(modules: readonly string[]): string {
  return `No manifest found in '${modules.join(', ')}'. Can't import the zip file.`;
}

/**
 * Which non-manifest entries are extracted: files listed in the manifest's
 * data, anything under `static`, and `i18n` .po files
 * (ir_module.py:373-382).
 */
export function shouldExtractArchiveEntry(
  filename: string,
  dataFiles: ReadonlyMap<string, readonly string[]>,
): boolean {
  const moduleName = archiveModuleName(filename);
  const isDataFile = (dataFiles.get(moduleName) ?? []).includes(filename);
  const isStatic = filename.startsWith(`${moduleName}/static`);
  const isTranslation = filename.startsWith(`${moduleName}/i18n`) && filename.endsWith('.po');
  return isDataFile || isStatic || isTranslation;
}

/**
 * The pure part of `_import_zipfile` (ir_module.py:337-393): manifest
 * discovery, data-file collection, dependency order, the missing-manifest
 * check and the extraction selection. Reading the zip, extracting files and
 * importing each module are caller-supplied.
 */
export function planArchiveImport(
  entries: readonly ArchiveEntry[],
  manifests: readonly ModuleManifest[],
  withDemo = false,
): ArchiveImportPlan {
  const manifestEntries = findManifestEntries(entries);
  const dataFiles = moduleDataFiles(manifests, withDemo);
  const dependencies = moduleDependencies(manifests);
  const importOrder = topologicalSort(dependencies);
  const moduleDirectories = manifestEntries.map((entry) => entry.moduleName);
  const missingManifestModules = modulesWithoutManifest(moduleDirectories, importOrder);
  const extractionEntries = entries
    .map((entry) => entry.filename)
    .filter((filename) => shouldExtractArchiveEntry(filename, dataFiles));
  const manifestFiles = manifestEntries.map((entry) => entry.filename);
  return {
    manifestFiles,
    dataFiles,
    dependencies,
    importOrder,
    missingManifestModules,
    extractionEntries,
    filesToExtract: [...manifestFiles, ...extractionEntries],
  };
}

/**
 * The error Odoo wraps around a module import failure
 * (ir_module.py:386-390); the traceback is the caller's error message.
 */
export function moduleImportErrorMessage(moduleName: string, errorMessage: string): string {
  return `Error while importing module '${moduleName}'.\n\n ${errorMessage} \n\n`;
}
