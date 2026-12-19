import { UserError } from './errors';
import type { ModuleManifest } from './manifest';

export const APPEND_DIRECTIVE = 'append';

/** Directives whose command form carries a target
 * (odoo/addons/base/models/ir_asset.py:17-25). */
export const DIRECTIVES_WITH_TARGET = ['after', 'before', 'replace'] as const;

export interface AssetCommand {
  directive: string;
  target: string | null;
  path: string;
}

export interface AssetRecordValues {
  name: string;
  directive: string;
  target: string | null;
  path: string;
  bundle: string;
}

/**
 * Port of `is_wildcard_glob` (odoo/addons/base/models/ir_asset.py:40-43):
 * `'*'` or `'['` or `']'` or `'?'` anywhere in the path.
 */
export function isWildcardGlob(path: string): boolean {
  return path.includes('*') || path.includes('[') || path.includes(']') || path.includes('?');
}

/**
 * Port of `IrAsset._process_command`
 * (odoo/addons/base/models/ir_asset.py:368-378): a string is an `append`
 * command without target; a list starting with a target directive is
 * `[directive, target, path]`; any other list is `[directive, path]`.
 */
export function processAssetCommand(command: string | readonly string[]): AssetCommand {
  if (typeof command === 'string') {
    return { directive: APPEND_DIRECTIVE, target: null, path: command };
  }
  const first = command[0];
  if ((DIRECTIVES_WITH_TARGET as readonly string[]).includes(first)) {
    const [directive, target, path] = command;
    if (path === undefined) {
      throw new Error(`Invalid asset command: ${JSON.stringify(command)}`);
    }
    return { directive, target, path };
  }
  const [directive, path] = command;
  if (path === undefined) {
    throw new Error(`Invalid asset command: ${JSON.stringify(command)}`);
  }
  return { directive, target: null, path };
}

/** Odoo ensures a leading slash on the asset path (ir_module.py:213). */
export function normalizeAssetPath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

/** `ir.asset.name` for an imported module (ir_module.py:214). */
export function assetRecordName(moduleName: string, bundle: string, path: string): string {
  return `${moduleName}.${bundle}.${path}`;
}

/** `ir.model.data.name` of a created asset (ir_module.py:230-235 in Odoo 20). */
export function assetXmlId(bundle: string, path: string): string {
  return `${bundle}_${path}`.replaceAll('.', '_');
}

/** The manifest's assets cannot contain wildcards (ir_module.py:203-211). */
export function wildcardAssetMessage(moduleName: string): string {
  return `The assets path in the manifest of imported module '${moduleName}' cannot contain glob wildcards (e.g., *, **).`;
}

/**
 * The `ir.asset` values generated for one bundle of an imported module
 * (ir_module.py:196-220). Odoo raises a UserError on a wildcard path.
 */
export function moduleAssetValues(
  moduleName: string,
  bundle: string,
  commands: readonly (string | readonly string[])[],
): AssetRecordValues[] {
  return commands.map((command) => {
    const { directive, target, path } = processAssetCommand(command);
    if (isWildcardGlob(path)) {
      throw new UserError(wildcardAssetMessage(moduleName));
    }
    const normalizedPath = normalizeAssetPath(path);
    return {
      name: assetRecordName(moduleName, bundle, normalizedPath),
      directive,
      target,
      path: normalizedPath,
      bundle,
    };
  });
}

/** Every asset value declared by a manifest, bundle by bundle (ir_module.py:199-215). */
export function manifestAssetValues(
  moduleName: string,
  assets: ModuleManifest['assets'],
): AssetRecordValues[] {
  const values: AssetRecordValues[] = [];
  for (const [bundle, commands] of Object.entries(assets ?? {})) {
    values.push(...moduleAssetValues(moduleName, bundle, commands));
  }
  return values;
}
