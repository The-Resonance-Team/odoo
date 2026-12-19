// Pure port of base_setup's KPI provider loading and summary collection.
//
// Sources: odoo-old/addons/base_setup/models/kpi_provider.py and
// odoo-old/addons/base_setup/controllers/kpi.py (Odoo 20 @ 67611077d3ee). The
// manifest scan, the imports, the database cursor, the API-key check and the
// HTTP route stay in the caller: these functions decide which hooks are valid
// and how provider results and errors are collected.

/** A provider function: `get_kpi_summary(cr, uid)` in Odoo. */
export type KpiProviderFunction = (...args: unknown[]) => unknown;

/**
 * `kpi.provider.get_kpi_summary` (kpi_provider.py:8-25): the base hook returns
 * no KPI; other modules override it.
 */
export function defaultKpiSummary(): readonly unknown[] {
  return [];
}

/** The manifest values `_get_kpi_providers` reads (kpi.py:34-39). */
export interface KpiManifest {
  readonly name: string;
  /** The manifest's `kpi_providers` entry: `'pkg.module:function'` strings. */
  readonly kpiProviders?: readonly string[];
}

/** One valid provider: a `(manifest.name, kpi_provider, fn)` tuple (kpi.py:69). */
export interface KpiProviderEntry {
  readonly addon: string;
  readonly hook: string;
  readonly provider: KpiProviderFunction;
}

/** An import that raised, logged as `Failed to import KPI provider ...` (kpi.py:61-63). */
export interface KpiProviderFailure {
  readonly addon: string;
  readonly hook: string;
  readonly error: unknown;
}

export interface KpiProvidersPlan {
  readonly providers: KpiProviderEntry[];
  /** Warning-level log lines, in Odoo's order. */
  readonly warnings: string[];
  /** Exception-level log lines, in Odoo's order. */
  readonly failures: KpiProviderFailure[];
}

/**
 * Imports `modulePath` inside `addon` (`import_module` at kpi.py:50-56). An
 * empty `modulePath` imports the addon root. Throwing models an import error.
 */
export type KpiModuleImporter = (
  addon: string,
  modulePath: string,
) => Record<string, unknown> | null | undefined;

/**
 * `_get_kpi_providers` (kpi.py:20-71): each manifest hook is split at its
 * first colon; a path starting with "." or a missing colon is invalid, a
 * missing function name is invalid after the import, a missing attribute is an
 * import failure, and only callables are kept. Warnings and failures are
 * returned instead of logged, and the `@cache` is the caller's.
 *
 * Odoo logs strings with Python `%r`; the messages here use single quotes.
 */
export function planKpiProviders(
  manifests: readonly (KpiManifest | null | undefined)[],
  importModule: KpiModuleImporter,
): KpiProvidersPlan {
  const providers: KpiProviderEntry[] = [];
  const warnings: string[] = [];
  const failures: KpiProviderFailure[] = [];
  for (const manifest of manifests) {
    if (!manifest) {
      continue;
    }
    for (const hook of manifest.kpiProviders ?? []) {
      const colon = hook.indexOf(':');
      const modulePath = colon === -1 ? hook : hook.slice(0, colon);
      const functionName = colon === -1 ? '' : hook.slice(colon + 1);
      if (modulePath.startsWith('.') || colon === -1) {
        warnings.push(
          `Invalid KPI provider hook path '${hook}' in addon '${manifest.name}'. ` +
            "Expected formats are 'pkg.module:function' or ':function'.",
        );
        continue;
      }
      try {
        const imported = importModule(manifest.name, modulePath);
        if (!functionName) {
          warnings.push(
            `KPI provider '${hook}' from addon '${manifest.name}' has an empty function name.`,
          );
          continue;
        }
        if (imported == null || !(functionName in imported)) {
          throw new Error(`KPI provider function '${functionName}' is missing`);
        }
        const provider = imported[functionName];
        if (typeof provider !== 'function') {
          warnings.push(`KPI provider '${hook}' from addon '${manifest.name}' is not callable.`);
          continue;
        }
        providers.push({
          addon: manifest.name,
          hook,
          provider: provider as KpiProviderFunction,
        });
      } catch (error) {
        failures.push({ addon: manifest.name, hook, error });
      }
    }
  }
  return { providers, warnings, failures };
}

/** The error entry of a failed provider (kpi.py:115-119), keyed as the JSON contract. */
export interface KpiSummaryError {
  readonly addon: string;
  readonly kpi_provider: string;
  readonly message: string;
}

export interface KpiSummaryCollection {
  readonly kpi_summary: unknown[];
  readonly errors: KpiSummaryError[];
}

/**
 * The provider loop of `_db_kpi_summary` (kpi.py:107-124): each provider's
 * result is extended into the summary, and a raising provider becomes an
 * error entry with Odoo's message instead of aborting the rest. The cursor
 * rollback in the `finally` is the caller's.
 */
export function collectKpiProviderSummaries(
  providers: readonly KpiProviderEntry[],
  runProvider: (entry: KpiProviderEntry) => readonly unknown[],
): KpiSummaryCollection {
  const kpiSummary: unknown[] = [];
  const errors: KpiSummaryError[] = [];
  for (const entry of providers) {
    try {
      kpiSummary.push(...runProvider(entry));
    } catch {
      const message = `get_kpi_summary error in addon '${entry.addon}', provider '${entry.hook}'`;
      errors.push({ addon: entry.addon, kpi_provider: entry.hook, message });
    }
  }
  return { kpi_summary: kpiSummary, errors };
}

/**
 * The version guard of `_db_kpi_summary` (kpi.py:94-100): a database is
 * ignored unless its installed `base` version starts with the running release
 * series, so a mismatched database behaves as if it did not exist.
 */
export function isDatabaseVersionCompatible(
  databaseVersion: string,
  releaseSeries: string,
): boolean {
  return databaseVersion.startsWith(releaseSeries);
}

/** The credential count above which the route refuses the request (kpi.py:166). */
export const MAX_KPI_CREDENTIALS = 500;

/**
 * `KpiController.kpi_summary` credential guard (kpi.py:166-167): more than 500
 * credentials raises `ValidationError("Too many credentials")`. Returns the
 * message or null; the caller raises it.
 */
export function checkCredentialsLimit(credentialsCount: number): string | null {
  return credentialsCount > MAX_KPI_CREDENTIALS ? 'Too many credentials' : null;
}
