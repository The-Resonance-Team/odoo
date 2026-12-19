import { splitext } from './python-path';

/**
 * Odoo 20 manifest file names: `__openerp__.py` was dropped
 * (odoo/modules/module.py:57).
 */
export const MANIFEST_NAMES = ['__manifest__.py'] as const;

/** Extensions Odoo loads as data files (ir_module.py:347-349 and 280-283). */
export const SUPPORTED_DATA_EXTENSIONS = ['.xml', '.csv', '.sql'] as const;

/**
 * The manifest keys base_import_module reads. Values are the parsed Python
 * literal of the manifest; parsing the file is caller-supplied.
 */
export interface ModuleManifest {
  name: string;
  depends?: readonly string[];
  data?: readonly string[];
  init_xml?: readonly string[];
  update_xml?: readonly string[];
  demo?: readonly string[];
  version?: string;
  installable?: boolean;
  icon?: string;
  assets?: Readonly<Record<string, readonly (string | readonly string[])[]>>;
  cloc_exclude?: readonly string[];
  [key: string]: unknown;
}

export interface ManifestEntry {
  moduleName: string;
  filename: string;
}

/** First path segment, the module name of an archive entry (ir_module.py:342). */
export function archiveModuleName(filename: string): string {
  return filename.split('/')[0];
}

/**
 * Manifest entries of an archive: files exactly one folder deep named like a
 * manifest, sorted by module name (ir_module.py:337-343).
 */
export function findManifestEntries(entries: Iterable<{ filename: string }>): ManifestEntry[] {
  const result: ManifestEntry[] = [];
  for (const entry of entries) {
    const parts = entry.filename.split('/');
    if (parts.length === 2 && (MANIFEST_NAMES as readonly string[]).includes(parts[1])) {
      result.push({ moduleName: parts[0], filename: entry.filename });
    }
  }
  return result.sort((left, right) =>
    left.moduleName < right.moduleName ? -1 : left.moduleName > right.moduleName ? 1 : 0,
  );
}

/** `terp.get('depends', [])` (ir_module.py:360). */
export function manifestDependencies(manifest: ModuleManifest): string[] {
  return [...(manifest.depends ?? [])];
}

/**
 * The data files an import reads: `data` + `init_xml` + `update_xml`,
 * plus `demo` when demo data is imported (ir_module.py:345-348).
 */
export function dataFilesToLoad(manifest: ModuleManifest, withDemo = false): string[] {
  return [
    ...(manifest.data ?? []),
    ...(manifest.init_xml ?? []),
    ...(manifest.update_xml ?? []),
    ...(withDemo ? (manifest.demo ?? []) : []),
  ];
}

/** Only .xml, .csv and .sql are loaded, case-insensitively (ir_module.py:349-351). */
export function isSupportedDataFile(filename: string): boolean {
  const extension = splitext(filename)[1].toLowerCase();
  return (SUPPORTED_DATA_EXTENSIONS as readonly string[]).includes(extension);
}

/** `files_to_import` after the extension filter (ir_module.py:345-351). */
export function importableDataFiles(manifest: ModuleManifest, withDemo = false): string[] {
  return dataFilesToLoad(manifest, withDemo).filter(isSupportedDataFile);
}
