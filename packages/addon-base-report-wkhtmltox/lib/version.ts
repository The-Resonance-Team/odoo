// Port of `parse_version` from odoo/tools/parse_version.py (setuptools
// 0.6c8), which base_report_wkhtmltox uses to compare wkhtmltopdf and
// wkhtmltoimage versions (ir_actions_report.py:73, :86, :289, :327).

const COMPONENT_RE = /(\d+|[a-z]+|\.|-)/;

// Python dict.get: unknown components stay unchanged.
const REPLACEMENTS: Readonly<Record<string, string>> = {
  '-': 'final-',
  '~': '',
  dev: '@',
  pre: 'c',
  preview: 'c',
  rc: 'c',
  saas: '',
  _: 'final-',
};

function* parseVersionParts(source: string): Generator<string> {
  for (const raw of source.split(COMPONENT_RE)) {
    const part = REPLACEMENTS[raw] ?? raw;
    if (!part || part === '.') {
      continue;
    }
    if ('0123456789'.includes(part[0])) {
      yield part.padStart(8, '0');
    } else {
      yield `*${part}`;
    }
  }
  yield '*final';
}

/**
 * `parse_version` (odoo/tools/parse_version.py:25-79): a chronologically
 * sortable tuple of strings; numeric parts are zero-padded to eight digits.
 */
export function parseVersion(version: string | null | undefined): string[] {
  const parts: string[] = [];
  for (const part of parseVersionParts((version || '0.1').toLowerCase())) {
    if (part.startsWith('*')) {
      if (part < '*final') {
        while (parts.at(-1) === '*final-') {
          parts.pop();
        }
      }
      while (parts.at(-1) === '00000000') {
        parts.pop();
      }
    }
    parts.push(part);
  }
  return parts;
}

/**
 * Python tuple comparison for two `parseVersion` keys: element-wise, and a
 * shorter tuple sorts before a longer one sharing its prefix.
 */
export function compareVersions(left: readonly string[], right: readonly string[]): number {
  const shared = Math.min(left.length, right.length);
  for (let index = 0; index < shared; index += 1) {
    if (left[index] < right[index]) {
      return -1;
    }
    if (left[index] > right[index]) {
      return 1;
    }
  }
  return Math.sign(left.length - right.length);
}

/** Convenience: `version` is at least `minimum` under `parseVersion`. */
export function versionAtLeast(version: string, minimum: string): boolean {
  return compareVersions(parseVersion(version), parseVersion(minimum)) >= 0;
}
