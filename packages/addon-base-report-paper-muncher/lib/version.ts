// Pure ports of paper-muncher discovery, version parsing and the decision
// that decides whether the binary can be used.
// Source: odoo-old/addons/base_report_paper_muncher/paper_muncher.py
//   constants :34-39
//   extract_version :374-379
//   paper_muncher :381-410
// parseVersion is Odoo's odoo/tools/parse_version.py (setuptools 0.6c8).
// Searching PATH, checking the fallback file, running the binary and the
// @cache stay with the caller: every function here takes plain values.

import { PaperMuncherError } from './errors';

export const FALLBACK_BIN_PATH = '/opt/paper-muncher/bin/paper-muncher';
export const MIN_REQUIRED_VERSION = '0.6';

export type PaperMuncherState = 'ok' | 'install';

export interface PaperMuncherInfo {
  readonly state: PaperMuncherState;
  readonly bin: string;
  readonly version: readonly string[];
}

const VERSION_OUTPUT_RE = /^paper-muncher v(\d+(?:\.\d+)*)/;
const COMPONENT_RE = /\d+|[a-z]+|\.|-/g;

// odoo/tools/parse_version.py: replace = {...}.get
const VERSION_REPLACEMENTS: Readonly<Record<string, string>> = {
  pre: 'c',
  preview: 'c',
  '-': 'final-',
  _: 'final-',
  rc: 'c',
  dev: '@',
  saas: '',
  '~': '',
};

/** `extract_version` (paper_muncher.py:374-379): the version after the marker. */
export function extractVersion(output: string | Uint8Array): string {
  const text = typeof output === 'string' ? output : new TextDecoder().decode(output);
  const match = VERSION_OUTPUT_RE.exec(text);
  if (!match) {
    throw new PaperMuncherError(
      `Could not find version in output: ${JSON.stringify(text)}`,
      'invalid-version',
    );
  }
  return match[1] ?? '';
}

// re.split of odoo/tools/parse_version.py's component_re, keeping the text
// between matches and the captured separators.
function splitComponents(value: string): string[] {
  const parts: string[] = [];
  let lastIndex = 0;
  for (const match of value.matchAll(COMPONENT_RE)) {
    const index = match.index ?? 0;
    parts.push(value.slice(lastIndex, index));
    parts.push(match[0]);
    lastIndex = index + match[0].length;
  }
  parts.push(value.slice(lastIndex));
  return parts;
}

// odoo/tools/parse_version.py: _parse_version_parts
function* versionParts(value: string): Generator<string> {
  for (const component of splitComponents(value)) {
    const part = VERSION_REPLACEMENTS[component] ?? component;
    if (!part || part === '.') continue;
    if ('0123456789'.includes(part[0] ?? '')) yield part.padStart(8, '0');
    else yield `*${part}`;
  }
  yield '*final';
}

/** `parse_version` (odoo/tools/parse_version.py:25-84): a sortable key. */
export function parseVersion(version: string): string[] {
  const parts: string[] = [];
  for (const part of versionParts((version || '0.1').toLowerCase())) {
    if (part.startsWith('*')) {
      if (part < '*final') {
        while (parts.at(-1) === '*final-') parts.pop();
      }
      // remove trailing zeros from each series of numeric parts
      while (parts.at(-1) === '00000000') parts.pop();
    }
    parts.push(part);
  }
  return parts;
}

/** Python tuple comparison of two `parseVersion` keys. */
export function compareVersionKeys(left: readonly string[], right: readonly string[]): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const a = left[index] ?? '';
    const b = right[index] ?? '';
    if (a < b) return -1;
    if (a > b) return 1;
  }
  if (left.length === right.length) return 0;
  return left.length < right.length ? -1 : 1;
}

/** Compare two version strings the way `parse_version(a) < parse_version(b)` does. */
export function compareVersions(left: string, right: string): number {
  return compareVersionKeys(parseVersion(left), parseVersion(right));
}

export interface BinPathResolution {
  /** Result of `find_in_path('paper-muncher')`, or null when it was not found. */
  readonly pathBin: string | null;
  /** Whether `FALLBACK_BIN_PATH` (or `fallbackBin`) is a file. */
  readonly fallbackExists: boolean;
  readonly fallbackBin?: string;
}

/** The binary path decision of `paper_muncher` (paper_muncher.py:385-391). */
export function resolveBinPath(input: BinPathResolution): string {
  if (input.pathBin) return input.pathBin;
  const fallback = input.fallbackBin ?? FALLBACK_BIN_PATH;
  if (!input.fallbackExists) {
    throw new PaperMuncherError('paper-muncher binary not found in PATH', 'bin-not-found');
  }
  return fallback;
}

export interface PaperMuncherProbe {
  readonly binPath: string;
  /** `--version` stdout, or null when running it failed (OSError/SubprocessError). */
  readonly versionOutput: string | Uint8Array | null;
  readonly minimumVersion?: string;
}

/**
 * `paper_muncher` (paper_muncher.py:381-410) without the process work: a
 * failed probe or an old version means 'install', otherwise 'ok'. Like Odoo,
 * unparseable output raises instead of falling back to 'install'.
 */
export function paperMuncherInfo(probe: PaperMuncherProbe): PaperMuncherInfo {
  if (probe.versionOutput === null) {
    return { state: 'install', bin: probe.binPath, version: [] };
  }
  const version = parseVersion(extractVersion(probe.versionOutput));
  const minimum = parseVersion(probe.minimumVersion ?? MIN_REQUIRED_VERSION);
  return {
    state: compareVersionKeys(version, minimum) < 0 ? 'install' : 'ok',
    bin: probe.binPath,
    version,
  };
}
