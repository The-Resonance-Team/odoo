// Compares `_get_tax_totals_summary`'s result captured from Odoo 20 with pkg-tax's. Odoo's snake_case keys are
// mapped to camelCase and Odoo's `False` for a missing display base amount or POS label is `null`. Every number
// is compared with Object.is (no tolerance, -0 differs from 0) and the key sets must be identical, so a key
// Odoo does not return (or returns when pkg-tax does not) is a diff.
import { show } from './vector-compare';

const NULL_WHEN_FALSE = ['displayBaseAmount', 'displayBaseAmountCurrency', 'groupLabel'];

const camel = (key: string): string =>
  key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** Odoo's summary with camelCase keys and `False` as `null` where Odoo uses it as "no value". */
export function toCamel(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) return value.map((item) => toCamel(item));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [camel(k), toCamel(v, camel(k))]),
    );
  }
  return value === false && NULL_WHEN_FALSE.includes(key) ? null : value;
}

function walk(path: string, want: unknown, got: unknown, diffs: string[]): void {
  if (typeof want === 'number' && typeof got === 'number') {
    if (!Object.is(want, got)) diffs.push(`${path}: expected ${show(want)}, got ${show(got)}`);
  } else if (Array.isArray(want) && Array.isArray(got)) {
    if (want.length !== got.length)
      diffs.push(`${path}.length: expected ${want.length}, got ${got.length}`);
    want.forEach((item, i) => walk(`${path}[${i}]`, item, got[i], diffs));
  } else if (
    want !== null &&
    got !== null &&
    typeof want === 'object' &&
    typeof got === 'object' &&
    !Array.isArray(want) &&
    !Array.isArray(got)
  ) {
    const wantKeys = Object.keys(want).sort();
    const gotKeys = Object.keys(got).sort();
    if (wantKeys.join() !== gotKeys.join()) {
      diffs.push(`${path} keys: expected [${wantKeys.join(', ')}], got [${gotKeys.join(', ')}]`);
    }
    for (const k of wantKeys) {
      walk(
        `${path}.${k}`,
        (want as Record<string, unknown>)[k],
        (got as Record<string, unknown>)[k],
        diffs,
      );
    }
  } else if (want !== got) {
    diffs.push(`${path}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
  }
}

/** One line per differing value, empty when the summaries are identical. */
export function compareSummary(
  name: string,
  odoo: Record<string, unknown>,
  ours: object,
): string[] {
  const diffs: string[] = [];
  walk(`${name} summary`, toCamel(odoo), ours, diffs);
  return diffs;
}
