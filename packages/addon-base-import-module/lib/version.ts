/**
 * Python `int()` accepts surrounding whitespace, a sign and digit groups
 * separated by single underscores; the value itself is never needed, only
 * whether the part parses.
 */
const PYTHON_INT_RE = /^\s*[+-]?\d(?:_?\d)*\s*$/;

/**
 * Port of `odoo.modules.module.adapt_version`
 * (odoo/modules/module.py:579-596).
 *
 * `series` is `odoo.release.series` ('20.0' in Odoo 20). A version with at
 * most three parts that does not already start with the series is prefixed
 * with it; the returned string is always the original spelling, never the
 * parsed parts.
 */
export function adaptVersion(version: string, series: string): string {
  const versionStrParts = version.split('.');
  if (versionStrParts.length < 2 || versionStrParts.length > 5) {
    throw new Error(`Invalid version ${JSON.stringify(version)}, must have between 2 and 5 parts`);
  }
  if (version.startsWith(series) && !/^\d+$/.test(versionStrParts[0])) {
    // Keep only digits for parsing, exactly like Odoo.
    versionStrParts[0] = [...versionStrParts[0]].filter((char) => /\d/.test(char)).join('');
  }
  for (const part of versionStrParts) {
    if (!PYTHON_INT_RE.test(part)) {
      throw new Error(`Invalid version ${JSON.stringify(version)}`);
    }
  }
  if (versionStrParts.length <= 3 && !version.startsWith(series)) {
    return `${series}.${version}`;
  }
  return version;
}

/**
 * Port of the `Manifest.version` property (odoo/modules/module.py:218-223):
 * the manifest version when it parses, otherwise the canonical '1.0'
 * version. Reading and validating the manifest file is caller-supplied.
 */
export function manifestVersion(version: string | undefined, series: string): string {
  try {
    return adaptVersion(version ?? '1.0', series);
  } catch {
    return adaptVersion('1.0', series);
  }
}

/**
 * Odoo module names are Python `\w` words of at most 256 characters
 * (odoo/modules/module.py:56 and 179-190, where `Manifest.__init__` rejects
 * anything else with FileNotFoundError).
 */
const MODULE_NAME_RE = /^[\p{L}\p{N}_]{1,256}$/u;

export function isValidModuleName(name: string): boolean {
  return MODULE_NAME_RE.test(name);
}
